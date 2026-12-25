"""Acoustic pronunciation check: how well the recording matches the expected sounds of each word.

Speech recognition answers "which word was meant" and forgives mistakes. Here a phoneme model (HuBERT, Apache-2.0,
fine-tuned on non-native English) says which sounds were actually produced. The recording is force-aligned with the
dictionary pronunciation, and every word is scored inside its own stretch of audio.
"""
import hashlib
import io
import logging
import os
import tempfile
import threading
import urllib.request
import wave
from dataclasses import dataclass
from functools import lru_cache
from itertools import product
from pathlib import Path
import numpy as np

log = logging.getLogger("lingualab")
MODEL_URL = ("https://huggingface.co/ron-jo/hubert-base-phoneme-en-onnx/resolve/"
    "f3bb2cd6e990ec859a9a2f7bb5e29d083893dd41/hubert_phoneme_int8.onnx")
MODEL_SHA256 = "87d0debefeef6ebbc2b5e5bcdafeeebf171714c424abe517c66cedac198eba06"
PHONES = ("AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH").split()
PHONE_ID = {phone: i for i, phone in enumerate(PHONES)}
BLANK = 40
VOWELS = {"AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW"}
RATE = 16000
HOP = 320
LOW = -1e9
# Weights fitted on speechocean762 (word scores by human raters); the threshold is stricter than that fit, chosen on
# recordings of 34 Polish speakers (Speech Accent Archive): 13% of their words flagged, 6% for native speakers.
WEIGHTS = np.array([-0.031, -0.47, 0.058, 1.641, -3.37])
THRESHOLD = -2.0
# Rough letter sounds, used only to keep the alignment in step over words missing from the dictionary.
LETTERS = {"a": "AE", "b": "B", "c": "K", "d": "D", "e": "EH", "f": "F", "g": "G", "h": "HH", "i": "IH", "j": "JH",
    "k": "K", "l": "L", "m": "M", "n": "N", "o": "AA", "p": "P", "q": "K", "r": "R", "s": "S", "t": "T", "u": "AH",
    "v": "V", "w": "W", "x": "K S", "y": "IY", "z": "Z"}


@dataclass(frozen=True)
class Sound:
    """Verdict for one spoken word and where it is in the recording (seconds), so the student can replay it."""
    needs_practice: bool | None
    start: float | None = None
    end: float | None = None


class Unavailable(Exception):
    """The acoustic check could not run; callers fall back to the transcript result."""


@lru_cache
def dictionary() -> dict[str, list[list[str]]]:
    import cmudict
    return cmudict.dict()


def variants(word: str, accent: str) -> list[tuple[int, ...]]:
    """Accepted pronunciations as phone ids; empty when the word is not in the dictionary."""
    word = word.lower().replace("’", "'")
    entries = dictionary().get(word) or (dictionary().get(word[:-2]) if word.endswith("'s") else None) or []
    found: list[tuple[str, ...]] = []
    for entry in entries[:4]:
        options = []
        for i, raw in enumerate(entry):
            phone, stress = raw.rstrip("012"), raw[-1]
            choice = [phone]
            if stress == "0" and phone in ("AH", "IH"):
                choice = [phone, "IH" if phone == "AH" else "AH"]
            if accent == "gb":
                following = entry[i + 1].rstrip("012") if i + 1 < len(entry) else ""
                if phone == "R" and following not in VOWELS:
                    choice = ["R", ""]
                elif phone == "ER":
                    choice = ["ER", "AH"]
                elif phone in ("AE", "AA", "AO"):
                    choice = {"AE": ["AE", "AA"], "AA": ["AA", "AO"], "AO": ["AO", "AA"]}[phone]
            options.append(choice)
        for combo in list(product(*options))[:12]:
            phones = tuple(p for p in combo if p)
            if phones and phones not in found:
                found.append(phones)
    return [tuple(PHONE_ID[p] for p in phones) for phones in found]


def filler(word: str) -> tuple[int, ...]:
    return tuple(PHONE_ID[p] for letter in word.lower() for p in LETTERS.get(letter, "").split())


def _states(seq):
    labels = np.full(2 * len(seq) + 1, BLANK)
    labels[1::2] = seq
    skip = np.zeros(len(labels), bool)
    skip[3::2] = labels[3::2] != labels[1:-2:2]
    return labels, skip


def viterbi(logp: np.ndarray, seq) -> list[tuple[int, int]] | None:
    """First and last frame of every phone on the best CTC path, or None when the audio is too short for it."""
    labels, skip = _states(seq)
    size = len(labels)
    score = np.full(size, LOW)
    score[0], score[1] = logp[0, BLANK], logp[0, labels[1]]
    back = np.zeros((len(logp), size), np.int8)
    columns = np.arange(size)
    for t in range(1, len(logp)):
        moves = np.stack([score, np.r_[LOW, score[:-1]], np.where(skip, np.r_[LOW, LOW, score[:-2]], LOW)])
        back[t] = moves.argmax(0)
        score = moves[back[t], columns] + logp[t, labels]
    state = size - 1 if score[-1] > score[-2] else size - 2
    if score[state] < LOW / 10:
        return None
    spans: list = [None] * len(seq)
    for t in range(len(logp) - 1, -1, -1):
        if state % 2:
            i = state // 2
            spans[i] = (t, spans[i][1] if spans[i] else t)
        state -= int(back[t, state])
    return spans


def likelihood(logp: np.ndarray, seq) -> float:
    if not len(seq):
        return float(logp[:, BLANK].sum())
    labels, skip = _states(seq)
    score = np.full(len(labels), LOW)
    score[0], score[1] = logp[0, BLANK], logp[0, labels[1]]
    for t in range(1, len(logp)):
        total = np.logaddexp(score, np.r_[LOW, score[:-1]])
        total = np.where(skip, np.logaddexp(total, np.r_[LOW, LOW, score[:-2]]), total)
        score = total + logp[t, labels]
    return float(np.logaddexp(score[-1], score[-2]))


def distance(a, b) -> int:
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        previous, row[0] = row[:], i
        for j, y in enumerate(b, 1):
            row[j] = min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (x != y))
    return row[-1]


def features(window: np.ndarray, phones) -> np.ndarray | None:
    spans = viterbi(window, phones)
    if spans is None:
        return None
    fits = []
    for i, phone in enumerate(phones):
        start = 0 if i == 0 else (spans[i - 1][1] + spans[i][0] + 1) // 2
        end = len(window) if i == len(phones) - 1 else (spans[i][1] + spans[i + 1][0] + 1) // 2
        part = window[max(start, spans[i][0] - 6):min(end, spans[i][1] + 7)]
        if not len(part):
            part = window[spans[i][0]:spans[i][1] + 1]
        others = np.delete(part[:, :39], phone, axis=1)
        fits.append(part[:, phone].max() - max(others.max(), -3))
    best = window.argmax(1)
    heard = [int(p) for i, p in enumerate(best) if p < 39 and (i == 0 or best[i - 1] != p)]
    n = len(phones)
    return np.array([np.clip(np.mean(np.clip(fits, -6, 3)), -6, 3), np.clip(min(fits), -8, 3),
        (likelihood(window, phones) - likelihood(window, heard)) / n, distance(heard, phones) / n, 1.0])


def score_words(logp: np.ndarray, spoken: list[str], accent: str) -> list[tuple[float | None, float | None, float | None]]:
    """Per spoken word: badness score (above THRESHOLD: needs practice; None: cannot be judged), start and end in seconds."""
    unknown = (None, None, None)
    accepted = [variants(word, accent) for word in spoken]
    chosen = [options[0] if options else filler(word) for options, word in zip(accepted, spoken)]
    sequence = [phone for phones in chosen for phone in phones]
    if not sequence or len(logp) < 2:
        return [unknown] * len(spoken)
    spans = viterbi(logp, sequence)
    if spans is None:
        return [unknown] * len(spoken)
    result: list[tuple[float | None, float | None, float | None]] = []
    at = 0
    for options, phones in zip(accepted, chosen):
        first, last = at, at + len(phones) - 1
        at += len(phones)
        if not phones:
            result.append(unknown)
            continue
        start = 0 if first == 0 else (spans[first - 1][1] + spans[first][0] + 1) // 2
        end = len(logp) if last == len(spans) - 1 else (spans[last][1] + spans[last + 1][0] + 1) // 2
        # Phone peaks are short, so replay a little more than the peaks but not the neighbouring words.
        times = (round(max(start - 2, spans[first][0] - 8, 0) * HOP / RATE, 2),
            round(min(end + 2, spans[last][1] + 10, len(logp)) * HOP / RATE, 2))
        window = logp[max(start, spans[first][0] - 6):min(end, spans[last][1] + 7)]
        scores = [float(f @ WEIGHTS) for f in (features(window, option) for option in options) if f is not None]
        result.append((min(scores) if scores else None, *times))
    return result


SKIP = 6.0  # cost (log-probability) of jumping over one word of the text
SETTLED = 0.25  # seconds of sound needed after a word before it is judged live


def follow(logp: np.ndarray, expected: list[str], accent: str) -> list[tuple[int, bool | None, float, float]]:
    """How far into `expected` a piece of reading got: (word index, needs practice, start, end) for every finished word.

    Unlike `viterbi`, the piece may begin and end at any word, and words may be skipped."""
    phones, owner = [], []
    for i, word in enumerate(expected):
        sounds = next(iter(variants(word, accent)), None) or filler(word)
        phones += sounds
        owner += [i] * len(sounds)
    if not phones or len(logp) < 2:
        return []
    labels, skip = _states(phones)
    owners = np.array(owner)
    begins = np.flatnonzero(np.r_[True, owners[1:] != owners[:-1]]) * 2  # the silence before each word
    toll = SKIP * np.arange(len(begins))
    columns = np.arange(len(labels))
    back = np.zeros((len(logp), len(labels)), np.int32)
    score = np.full(len(labels), LOW)
    score[begins] = logp[0, BLANK] - toll
    score[begins + 1] = logp[0, labels[begins + 1]] - toll
    for t in range(1, len(logp)):
        moves = np.stack([score, np.r_[LOW, score[:-1]], np.where(skip, np.r_[LOW, LOW, score[:-2]], LOW)])
        step = moves.argmax(0)
        score, origin = moves[step, columns], columns - step
        reach = score[begins] + toll
        best = np.maximum.accumulate(reach)
        source = np.maximum.accumulate(np.where(reach == best, np.arange(len(begins)), 0))
        jump = best - toll > score[begins]
        score[begins] = best - toll
        origin[begins] = np.where(jump, origin[begins[source]], origin[begins])
        back[t] = origin
        score = score + logp[t, labels]
    state = int(score.argmax())
    spans: dict[int, tuple[int, int]] = {}
    for t in range(len(logp) - 1, -1, -1):
        if state % 2:
            spans[state // 2] = (t, spans.get(state // 2, (t, t))[1])
        state = int(back[t, state])
    finished = [i for i in range(len(expected)) if (own := np.flatnonzero(owners == i)).size and all(int(k) in spans for k in own)
        and (len(logp) - spans[int(own[-1])][1]) * HOP / RATE > SETTLED]
    if not finished:
        return []
    result = []
    for i in finished:
        own = np.flatnonzero(owners == i)
        first, last = int(own[0]), int(own[-1])
        before, after = spans.get(first - 1), spans.get(last + 1)
        start = max(spans[first][0] - 6, (before[1] + spans[first][0] + 1) // 2 if before else 0)
        end = min(spans[last][1] + 7, (spans[last][1] + after[0] + 1) // 2 if after else len(logp))
        scores = [float(f @ WEIGHTS) for f in (features(logp[start:end], option) for option in variants(expected[i], accent)) if f is not None]
        result.append((i, min(scores) > THRESHOLD if scores else None, start * HOP / RATE, end * HOP / RATE))
    return result


def samples_of(audio: bytes) -> np.ndarray:
    try:
        with wave.open(io.BytesIO(audio), "rb") as wav:
            if (wav.getframerate(), wav.getsampwidth(), wav.getnchannels()) != (RATE, 2, 1):
                raise Unavailable("expected 16 kHz mono PCM")
            data = np.frombuffer(wav.readframes(wav.getnframes()), "<i2").astype(np.float32) / 32768
    except (wave.Error, EOFError, ValueError) as exc:
        raise Unavailable("unreadable recording") from exc
    if len(data) < RATE // 2:
        raise Unavailable("recording too short")
    return data


_lock = threading.Lock()
_session = None


def model_file() -> Path:
    """The model is too large for the repository, so it is fetched once per server instance and verified by checksum."""
    path = Path(os.environ.get("PRONUNCIATION_MODEL_PATH") or Path(tempfile.gettempdir()) / f"phonemes-{MODEL_SHA256[:12]}.onnx")
    if path.exists():
        return path
    digest = hashlib.sha256()
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as target:
        try:
            with urllib.request.urlopen(MODEL_URL, timeout=60) as source:
                while block := source.read(1 << 20):
                    digest.update(block)
                    target.write(block)
            if digest.hexdigest() != MODEL_SHA256:
                raise Unavailable("model checksum mismatch")
            target.close()
            os.replace(target.name, path)
        except BaseException:
            Path(target.name).unlink(missing_ok=True)
            raise
    return path


def session():
    global _session
    with _lock:
        if _session is None:
            import onnxruntime
            options = onnxruntime.SessionOptions()
            options.enable_cpu_mem_arena = False
            _session = onnxruntime.InferenceSession(str(model_file()), options, providers=["CPUExecutionProvider"])
        return _session


def posteriors(samples: np.ndarray) -> np.ndarray:
    """Log-probabilities per 20 ms frame. Long recordings run in overlapping pieces: attention memory grows with length²."""
    samples = (samples - samples.mean()) / np.sqrt(samples.var() + 1e-7)
    model, piece, margin = session(), 15 * RATE, RATE
    parts = []
    for start in range(0, len(samples), piece):
        if start and len(samples) - start < RATE // 2:
            break  # the previous piece already covered this tail
        last = len(samples) - (start + piece) < RATE // 2
        left = max(0, start - margin)
        chunk = samples[left:len(samples) if last else start + piece + margin]
        logits = model.run(None, {"input_values": chunk[None].astype(np.float32)})[0][0]
        skip = (start - left) // HOP
        parts.append(logits[skip:] if last else logits[skip:skip + piece // HOP])
    logits = np.concatenate(parts).astype(np.float64)
    return logits - np.logaddexp.reduce(logits, axis=1, keepdims=True)


def assess(audio: bytes, spoken: list[str], accent: str) -> list[Sound]:
    """One verdict per spoken word: True = needs practice, False = pronounced well, None = could not be judged."""
    try:
        scores = score_words(posteriors(samples_of(audio)), spoken, accent)
    except Unavailable:
        raise
    except Exception as exc:
        log.warning("Pronunciation check failed: %s", type(exc).__name__)
        raise Unavailable("acoustic model failed") from exc
    return [Sound(None if score is None else score > THRESHOLD, start, end) for score, start, end in scores]


def track(audio: bytes, expected: list[str], accent: str) -> list[tuple[int, bool | None, float, float]]:
    """`follow` for a few seconds of recording."""
    try:
        samples = samples_of(audio)
        if np.abs(samples).max() < 0.01:
            return []
        return follow(posteriors(samples), expected, accent)
    except Unavailable:
        raise
    except Exception as exc:
        log.warning("Live tracking failed: %s", type(exc).__name__)
        raise Unavailable("acoustic model failed") from exc
