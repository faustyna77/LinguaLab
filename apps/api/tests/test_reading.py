import pytest
from lingualab import reading as reading_module
from lingualab.ai import AI
from lingualab.pronunciation import Sound
from lingualab.cloudflare_ai import ProviderUnavailable
from conftest import headers, upload
from test_ai_providers import config

PASSAGE = "Learning English makes technical discussions easier. Practice every day to improve your skills."


def wav(text):
    return b"RIFF\x24\x08\x00\x00WAVEfmt " + b"\x00" * 1100 + b"mock-transcript:" + text.encode()


def ready_document(client, auth):
    doc = upload(client, auth)
    assert client.post(f"/v1/documents/{doc['id']}/process", headers=auth).status_code == 200
    return doc


def start(client, auth, **body):
    doc = ready_document(client, auth)
    response = client.post("/v1/readings", headers=auth, json={"document_id": doc["id"], **body})
    assert response.status_code == 201, response.text
    return response.json()


def read(client, auth, reading, text):
    return client.post(f"/v1/readings/{reading['id']}/attempts", headers={**auth, "Content-Type": "audio/wav"}, content=wav(text))


def statuses(reading):
    return [(t["text"], t["status"]) for s in reading["sentences"] for t in s["tokens"]]


def test_check_marks_each_word_right_wrong_or_missed():
    result = reading_module.check("It's a well-known fact, isn't it? Yes — I think so.",
        "its a well known fact is it yes i think")
    marks = [m["status"] for m in result["tokens"]]
    # "It's" and "isn't" were heard differently, the dash is skipped, the unread "so." is missed.
    assert marks == ["wrong", "ok", "ok", "ok", "wrong", "ok", "ok", "skip", "ok", "ok", "missed"]
    assert result["total"] == 10 and result["correct"] == 7


def test_check_exact_reading_is_all_green_and_ignores_extra_words():
    result = reading_module.check("Practice every day.", "well practice every day okay")
    assert [m["status"] for m in result["tokens"]] == ["ok", "ok", "ok"] and result["correct"] == result["total"] == 3


def test_check_reports_what_was_heard():
    result = reading_module.check("The thought was rough.", "the tought was rough")
    assert result["tokens"][1] == {"status": "wrong", "heard": "tought"}
    assert result["tokens"][0]["status"] == "ok"


def test_reading_flow(client):
    auth = headers(client)
    reading = start(client, auth, level="A2", accent="us")
    assert reading["accent"] == "us" and reading["attempt"] is None and reading["attempt_count"] == 0
    assert [(t["text"], t["status"]) for t in reading["sentences"][0]["tokens"]][:2] == [("Learning", "idle"), ("English", "idle")]
    assert len(reading["sentences"]) == 2
    first = read(client, auth, reading, "Learning English makes technical discussions easier. Practice every day to improve your skills.")
    assert first.status_code == 201, first.text
    assert first.json()["attempt"]["accuracy"] == 100 and not any(s["has_errors"] for s in first.json()["sentences"])
    second = read(client, auth, reading, "Learning English makes technical discussions easy. Practice every day improve your skills.")
    body = second.json()
    marks = dict(statuses(body))
    assert marks["easier."] == "wrong" and marks["to"] == "missed" and marks["Learning"] == "ok"
    heard = [t["heard"] for s in body["sentences"] for t in s["tokens"] if t["text"] == "easier."]
    assert heard == ["easy"]
    assert body["sentences"][0]["has_errors"] and body["sentences"][1]["has_errors"]
    assert body["attempt"]["accuracy"] < 100 and body["attempt_count"] == 2 and body["best_accuracy"] == 100
    stored = client.get(f"/v1/readings/{reading['id']}", headers=auth).json()
    assert stored["attempt"]["transcript"].startswith("Learning English makes technical discussions easy.")
    assert statuses(stored) == statuses(body)
    listing = client.get("/v1/readings", headers=auth).json()
    assert listing[0]["id"] == reading["id"] and listing[0]["attempt_count"] == 2 and listing[0]["best_accuracy"] == 100
    assert listing[0]["preview"].startswith("Learning English")
    assert client.delete(f"/v1/readings/{reading['id']}", headers=auth).status_code == 204
    assert client.get(f"/v1/readings/{reading['id']}", headers=auth).status_code == 404


def test_model_pronunciation_of_word_and_sentence(client):
    auth = headers(client)
    reading = start(client, auth)
    url = f"/v1/readings/{reading['id']}/audio"
    for params in ({"word": 1}, {"word": 6}, {"sentence": 0}, {"sentence": 1}):
        response = client.get(url, params=params, headers=auth)
        assert response.status_code == 200 and response.content[:4] == b"RIFF", params
    assert client.get(url, params={"word": 99}, headers=auth).status_code == 404
    assert client.get(url, params={"sentence": 5}, headers=auth).status_code == 404
    assert client.get(url, headers=auth).status_code == 422
    assert client.get(url, params={"word": 1, "sentence": 0}, headers=auth).status_code == 422
    assert client.get(url, params={"word": -1}, headers=auth).status_code == 422


def test_only_the_passage_text_is_ever_spoken(client, monkeypatch):
    auth = headers(client)
    reading = start(client, auth)
    spoken = []
    original = AI.audio
    monkeypatch.setattr(AI, "audio", lambda self, text, accent, voice=None: (spoken.append(text), original(self, text, accent, voice))[1])
    client.get(f"/v1/readings/{reading['id']}/audio", params={"word": 2}, headers=auth)
    client.get(f"/v1/readings/{reading['id']}/audio", params={"sentence": 1}, headers=auth)
    assert spoken == ["makes", "Practice every day to improve your skills."]


def test_readings_are_private(client):
    owner, other = headers(client), headers(client, "bob@example.test")
    reading = start(client, owner)
    for method, path in (("get", ""), ("delete", ""), ("get", "/audio?word=1")):
        assert getattr(client, method)(f"/v1/readings/{reading['id']}{path}", headers=other).status_code == 404
    assert read(client, other, reading, PASSAGE).status_code == 404
    assert client.get("/v1/readings", headers=other).json() == []
    foreign = client.post("/v1/readings", headers=other, json={"document_id": ready_document(client, owner)["id"]})
    assert foreign.status_code == 404


def test_requires_a_ready_document_and_valid_options(client):
    auth = headers(client)
    pending = upload(client, auth)
    assert client.post("/v1/readings", headers=auth, json={"document_id": pending["id"]}).status_code == 409
    doc = ready_document(client, auth)
    assert client.post("/v1/readings", headers=auth, json={"document_id": doc["id"], "level": "Z9"}).status_code == 422
    assert client.post("/v1/readings", headers=auth, json={"document_id": doc["id"], "accent": "fr"}).status_code == 422


def test_invalid_recordings(client):
    auth = headers(client)
    reading = start(client, auth)
    url = f"/v1/readings/{reading['id']}/attempts"
    assert client.post(url, headers={**auth, "Content-Type": "audio/wav"}, content=b"not a wav" * 200).status_code == 422
    assert client.post(url, headers=auth, json={"text": "hello"}).status_code == 415
    big = b"RIFF\x24\x08\x00\x00WAVE" + b"\x00" * (3 * 1024 * 1024)
    assert client.post(url, headers={**auth, "Content-Type": "audio/wav"}, content=big).status_code == 413
    assert read(client, auth, reading, "...").status_code == 422
    assert client.get(f"/v1/readings/{reading['id']}", headers=auth).json()["attempt_count"] == 0


def test_daily_limits(client, monkeypatch):
    auth = headers(client)
    monkeypatch.setenv("MAX_DAILY_READINGS", "1")
    monkeypatch.setenv("MAX_DAILY_READING_ATTEMPTS", "1")
    from lingualab.config import settings
    settings.cache_clear()
    doc = ready_document(client, auth)
    reading = client.post("/v1/readings", headers=auth, json={"document_id": doc["id"]}).json()
    assert client.post("/v1/readings", headers=auth, json={"document_id": doc["id"]}).status_code == 429
    assert read(client, auth, reading, PASSAGE).status_code == 201
    assert read(client, auth, reading, PASSAGE).status_code == 429


def test_provider_failure_stores_nothing(client, monkeypatch):
    auth = headers(client)
    reading = start(client, auth)
    def fail(*args, **kwargs):
        raise ProviderUnavailable("down")
    monkeypatch.setattr(AI, "transcribe", fail)
    assert read(client, auth, reading, PASSAGE).status_code == 503
    assert client.get(f"/v1/readings/{reading['id']}", headers=auth).json()["attempt_count"] == 0


def provider(text):
    ai = AI(config())
    ai.text = lambda *args, **kwargs: text
    return ai


def test_passage_generation_accepts_plain_text_and_rejects_digits():
    good = "Engineers test every part of a system. Small checks find big problems early, and that saves time for everyone on the team."
    assert provider(f'"{good}"').passage("context", "B1") == good
    with pytest.raises(ValueError):
        provider("Version 2 is ready. It was released in 2024 and it works well for all of the people who use it.").passage("context", "B1")
    with pytest.raises(ValueError):
        provider("Too short.").passage("context", "B1")


def test_reading_only_the_start_keeps_the_start_green():
    result = reading_module.check("Learning English makes technical discussions easier.", "i am learning english")
    assert [m["status"] for m in result["tokens"]] == ["ok", "ok", "missed", "missed", "missed", "missed"]


def test_a_mispronounced_word_between_matches_is_marked_with_what_was_heard():
    result = reading_module.check("Practice every day to improve.", "practice every dey to improve")
    assert [m["status"] for m in result["tokens"]] == ["ok", "ok", "wrong", "ok", "ok"] and result["tokens"][2]["heard"] == "dey"


def test_sounds_mark_recognised_words_that_were_mispronounced():
    result = reading_module.check("She thought about Kubernetes.", "well she thought about kubernetes",
        [Sound(False), Sound(False, .5, .7), Sound(True, .7, 1.2), Sound(False, 1.2, 1.5), Sound(None)])
    assert [m["status"] for m in result["tokens"]] == ["ok", "mispronounced", "ok", "unrated"]
    assert result["tokens"][1]["start"] == .7 and result["tokens"][1]["end"] == 1.2 and "start" not in result["tokens"][3]
    assert result["correct"] == 3


def test_attempt_uses_the_acoustic_check_and_falls_back_when_it_fails(client, monkeypatch):
    from types import SimpleNamespace
    auth = headers(client)
    reading = start(client, auth)
    real = reading_module.settings()
    monkeypatch.setattr(reading_module, "settings", lambda: SimpleNamespace(pronunciation_check=True, provider=lambda task: "cloudflare",
        max_turn_audio_bytes=real.max_turn_audio_bytes, max_daily_reading_attempts=9))
    monkeypatch.setattr(reading_module.pronunciation, "assess", lambda audio, spoken, accent: [Sound(w == "english", i, i + 1) for i, w in enumerate(spoken)])
    result = read(client, auth, reading, PASSAGE).json()
    assert result["attempt"]["assessment"] == "pronunciation" and dict(statuses(result))["English"] == "mispronounced"
    assert result["sentences"][0]["has_errors"] and not result["sentences"][1]["has_errors"]
    def fail(*args):
        raise reading_module.pronunciation.Unavailable("no model")
    monkeypatch.setattr(reading_module.pronunciation, "assess", fail)
    result = read(client, auth, reading, PASSAGE).json()
    assert result["attempt"]["assessment"] == "transcript" and result["attempt"]["accuracy"] == 100


def test_live_listening_returns_words_and_stores_only_a_counter(client, monkeypatch):
    auth = headers(client)
    reading = start(client, auth)
    url = f"/v1/readings/{reading['id']}/listen"
    sound = {**auth, "Content-Type": "audio/wav"}
    monkeypatch.setenv("MAX_DAILY_LIVE_REQUESTS", "2")
    from lingualab.config import settings
    settings.cache_clear()
    response = client.post(url, headers=sound, content=wav("learning  english"))
    assert response.status_code == 200 and [(w["i"], w["status"]) for w in response.json()["words"]] == [(0, "ok"), (1, "ok")]
    assert client.get(url, headers=auth).status_code == 204
    assert client.post(url, headers=sound, content=wav("x") + b"\x00" * 300 * 1024).status_code == 413
    assert client.post(url, headers=auth, json={}).status_code == 415
    other = headers(client, "other@example.test")
    assert client.post(url, headers={**other, "Content-Type": "audio/wav"}, content=wav("x")).status_code == 404
    assert client.post(url, headers=sound, content=wav("makes")).status_code == 200
    assert client.post(url, headers=sound, content=wav("makes")).status_code == 429
    assert client.get(f"/v1/readings/{reading['id']}", headers=auth).json()["attempt_count"] == 0


def test_live_words_map_back_to_tokens(monkeypatch):
    monkeypatch.setattr(reading_module, "uses_sounds", lambda: True)
    tokens = "Skip a well-known fact — it works".split()
    asked = []
    def track(audio, spoken, accent):
        asked.append(spoken)
        return [(0, False, .1, .2), (1, False, .3, .4), (2, True, .4, .6), (3, False, .6, .8), (4, False, .9, 1.0)]
    monkeypatch.setattr(reading_module.pronunciation, "track", track)
    found = reading_module.heard_words(tokens, 1, b"", "gb")
    assert asked == [["a", "well", "known", "fact", "it", "works"]]
    assert [(w["i"], w["status"]) for w in found] == [(1, "ok"), (2, "mispronounced"), (3, "ok"), (4, "ok"), (5, "ok")]
    assert (found[1]["start"], found[1]["end"]) == (.3, .6)


def test_reading_is_checked_by_sound_when_speech_recognition_is_down(client, monkeypatch):
    auth = headers(client)
    reading = start(client, auth)
    def fail(*args, **kwargs):
        raise ProviderUnavailable("limit")
    monkeypatch.setattr(AI, "transcribe", fail)
    monkeypatch.setattr(reading_module, "uses_sounds", lambda: True)
    monkeypatch.setattr(reading_module.pronunciation, "track", lambda audio, spoken, accent: [(0, False, .1, .4), (1, True, .4, .9), (3, None, 1.2, 1.5)])
    result = read(client, auth, reading, "")
    assert result.status_code == 201, result.text
    assert [status for _, status in statuses(result.json())][:5] == ["ok", "mispronounced", "missed", "unrated", "missed"]
    assert result.json()["attempt"]["assessment"] == "pronunciation"
    assert result.json()["sentences"][0]["tokens"][1]["start"] == .4
    monkeypatch.setattr(reading_module.pronunciation, "track", lambda *args: [])
    assert read(client, auth, reading, "").status_code == 422
