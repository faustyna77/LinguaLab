"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, Square, Volume2, Trash2, BookText, ArrowRight, RotateCcw, X, Check, Play, Repeat } from "lucide-react";
import { request, apiBase, useRemote, type Material } from "@/lib/api";
import { accessToken } from "@/lib/auth";
import { blobToWav, sliceWav } from "@/lib/wav";
import { liveMarks, type LiveMark } from "@/lib/live-align";
import { listenLive, type Heard } from "@/lib/live-listen";
import { PageHeading, ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Token = { i: number; text: string; status: "idle" | "ok" | "wrong" | "missed" | "mispronounced" | "unrated" | "skip"; heard: string; start?: number; end?: number };
type Sentence = { i: number; tokens: Token[]; has_errors: boolean };
type Attempt = { id: string; transcript: string; accuracy: number; assessment?: "pronunciation" | "transcript"; correct: number; total: number };
type Reading = { id: string; level: string; accent: string; filename: string | null; created_at: string; sentences: Sentence[];
  attempt: Attempt | null; attempt_count: number; best_accuracy: number | null };
type Summary = { id: string; filename: string | null; level: string; accent: string; created_at: string; preview: string; attempt_count: number; best_accuracy: number | null };
// A beginner needs roughly a minute for 70 words; 80 s of 16 kHz mono WAV stays below the 3 MB upload limit.
const MAX_SECONDS = 80;
const prefsKey = "lingualab-reading-prefs";
// The browser's own speech recogniser (Chrome, Edge) gives interim words while the student is still reading.
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((event: { error: string }) => void) | null };
// Safari (and every iOS browser) mutes the recording as soon as its speech recogniser starts, so only the first words would be saved.
// There, and where no recogniser exists, short pieces of the recording go to our API instead (lib/live-listen).
const recogniserMutesRecording = () => /AppleWebKit\//.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent);
function recognitionClass(): (new () => Recognition) | undefined {
  if (typeof window === "undefined" || recogniserMutesRecording()) return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}
const HOVER_DELAY = 350;
// The student's latest recordings by attempt id: kept in this tab only (never on the server), so reopening a text can still play them.
const recordings = new Map<string, Blob>();
const MAX_RECORDINGS = 5;
function keepRecording(attempt: string, wav: Blob) {
  recordings.set(attempt, wav);
  if (recordings.size > MAX_RECORDINGS) recordings.delete(recordings.keys().next().value!);
}

export default function ReadingPage() {
  const materials = useRemote<Material[]>("/v1/documents");
  const past = useRemote<Summary[]>("/v1/readings");
  const [document, setDocument] = useState("");
  const [level, setLevel] = useState("B1");
  const [accent, setAccent] = useState("gb");
  const [reading, setReading] = useState<Reading>();
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [loadingAudio, setLoadingAudio] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const liveSource = useSyncExternalStore(() => () => {}, () => recognitionClass() ? "browser" : "server", () => "");
  // Only read after hydration: the checkbox renders solely when `liveSource`, which is empty on the server.
  const [own, setOwn] = useState<{ attempt: string; wav: Blob }>();
  const [picked, setPicked] = useState<number>();
  const playback = useRef(0);
  const [liveOn, setLiveOn] = useState(() => {
    try { return JSON.parse(localStorage.getItem(prefsKey) || "{}").live !== false; } catch { return true; }
  });
  const [live, setLive] = useState<LiveMark[]>();
  const recognition = useRef<Recognition | undefined>(undefined);
  const listening = useRef(false);
  const listener = useRef<{ stop(): void } | undefined>(undefined);
  const liveTokens = useRef<string[]>([]);
  const liveHeard = useRef("");
  const player = useRef<HTMLAudioElement>(null);
  const cache = useRef(new Map<string, string>());
  const hover = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const recorder = useRef<MediaRecorder | undefined>(undefined);
  const chunks = useRef<Blob[]>([]);
  const discard = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const ready = materials.data?.filter(m => m.status === "ready") || [];

  // The first use after a break has to load the sound model on the server, so ask for it while the student looks at the text.
  const readingId = reading?.id;
  useEffect(() => {
    if (readingId && liveOn && liveSource === "server") void request<void>(`/v1/readings/${readingId}/listen`).catch(() => undefined);
  }, [readingId, liveOn, liveSource]);

  function chooseLive(value: boolean) {
    setLiveOn(value);
    try { localStorage.setItem(prefsKey, JSON.stringify({ live: value })); } catch { /* preferences are optional */ }
  }

  function startLive(current: Reading, stream: MediaStream, context?: AudioContext) {
    const Recognizer = recognitionClass();
    if (!liveOn || (!Recognizer && !context)) { setLive(undefined); return; }
    const tokens = current.sentences.flatMap(sentence => sentence.tokens.map(token => token.text));
    if (!Recognizer) {
      setLive(liveMarks(tokens, "", false));
      try {
        listener.current = listenLive(stream, context!, tokens.length,
          async (wav, from) => (await request<{ words: Heard[] }>(`/v1/readings/${current.id}/listen`, { method: "POST", body: wav, headers: { "Content-Type": "audio/wav", "X-First-Word": String(from) } })).words,
          marks => setLive(marks),
          () => { stopListener(); setLive(undefined); setNotice("Podświetlanie na żywo jest chwilowo niedostępne. Czytaj dalej, dokładny wynik pokażemy na końcu."); });
      } catch { void context!.close(); setLive(undefined); }
      return;
    }
    const recognizer = new Recognizer();
    recognizer.lang = current.accent === "gb" ? "en-GB" : "en-US";
    recognizer.continuous = true; recognizer.interimResults = true;
    let earlier = "", now = "";
    liveTokens.current = tokens; liveHeard.current = "";
    const show = () => { liveHeard.current = `${earlier} ${now}`; setLive(liveMarks(tokens, liveHeard.current, !listening.current)); };
    recognizer.onresult = event => { now = Array.from(event.results).map(result => result[0].transcript).join(" "); show(); };
    // Browsers end the session after a pause; keep listening while the student is still recording.
    recognizer.onend = () => {
      earlier = `${earlier} ${now}`.trim(); now = "";
      if (listening.current) { try { recognizer.start(); } catch { /* already running */ } }
    };
    recognizer.onerror = event => {
      if (["not-allowed", "service-not-allowed", "network", "audio-capture", "language-not-supported"].includes(event.error)) {
        listening.current = false; recognition.current = undefined; setLive(undefined);
        setNotice("Podświetlanie na żywo jest niedostępne. Dokładny wynik pokażemy po zakończeniu czytania.");
      }
    };
    listening.current = true; recognition.current = recognizer; setLive(liveMarks(tokens, "", false));
    try { recognizer.start(); } catch { listening.current = false; recognition.current = undefined; setLive(undefined); }
  }
  function stopListener() { listener.current?.stop(); listener.current = undefined; }
  function stopLive() {
    if (listener.current) { stopListener(); return; } // the words heard so far stay marked until the accurate check arrives
    const active = recognition.current;
    listening.current = false; recognition.current = undefined;
    if (!active) return;
    try { active.stop(); } catch { /* not started */ }
    // The last word is no longer "still being said": show the final picture until the accurate check arrives.
    setLive(liveMarks(liveTokens.current, liveHeard.current, true));
  }

  function forgetAudio() { cache.current.forEach(url => URL.revokeObjectURL(url)); cache.current.clear(); }
  useEffect(() => () => {
    discard.current = true; clearInterval(timer.current); clearTimeout(hover.current);
    stopListener(); listening.current = false; try { recognition.current?.stop(); } catch { /* not started */ }
    if (recorder.current?.state === "recording") recorder.current.stop();
    forgetAudio();
  }, []);

  async function reference(reading: Reading, query: string) {
    const key = `${reading.id}?${query}`;
    let url = cache.current.get(key);
    if (!url) {
      setLoadingAudio(query);
      // `v` skips copies browsers cached (for a day) before the server corrected the length in the sound header.
      try {
        const response = await fetch(`${apiBase}/v1/readings/${reading.id}/audio?${query}&v=2`, { headers: { Authorization: `Bearer ${await accessToken()}` } });
        if (!response.ok) throw new Error("audio");
        url = URL.createObjectURL(await response.blob());
        cache.current.set(key, url);
      } finally { setLoadingAudio(""); }
    }
    return url;
  }
  async function mine(token?: Token) {
    if (!own) throw new Error("recording");
    const key = `own:${own.attempt}:${token?.i ?? "all"}`;
    let url = cache.current.get(key);
    if (!url) {
      url = URL.createObjectURL(token ? await sliceWav(own.wav, token.start ?? 0, token.end ?? 0) : own.wav);
      cache.current.set(key, url);
    }
    return url;
  }
  /** Plays the sounds one after another; starting anything else cancels the rest. */
  async function playAll(...sources: (() => Promise<string>)[]) {
    const run = ++playback.current;
    clearTimeout(hover.current); player.current?.pause(); setNotice("");
    try {
      for (const source of sources) {
        const url = await source();
        const element = player.current;
        if (!element || run !== playback.current) return;
        element.src = url;
        await element.play();
        // Listen only now: the pause event of the sound interrupted above arrives late and must not end this one.
        if (!element.paused) await new Promise<void>(resolve => { element.onended = () => resolve(); element.onpause = () => resolve(); });
        if (run !== playback.current) return;
      }
    } catch { if (run === playback.current) setNotice("Nie udało się odtworzyć dźwięku. Spróbuj ponownie za chwilę."); }
  }
  const play = (reading: Reading, query: string) => playAll(() => reference(reading, query));
  const canReplay = (token: Token) => !!own && own.attempt === reading?.attempt?.id && token.start !== undefined && token.end !== undefined;
  function pick(token: Token) {
    if (!reading || recording) return;
    setPicked(token.i);
    void (canReplay(token) ? playAll(() => mine(token), () => reference(reading, `word=${token.i}`)) : play(reading, `word=${token.i}`));
  }
  function forgetRecording() { setOwn(undefined); setPicked(undefined); }

  function intent(token: Token) {
    if (!reading || recording) return;
    clearTimeout(hover.current);
    hover.current = setTimeout(() => void play(reading, `word=${token.i}`), HOVER_DELAY);
  }

  async function begin(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setNotice(""); player.current?.pause();
    try {
      const created = await request<Reading>("/v1/readings", { method: "POST", body: JSON.stringify({ document_id: document, level, accent }) });
      forgetAudio(); forgetRecording(); setReading(created); past.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się przygotować tekstu."); }
    finally { setBusy(false); }
  }

  async function open(summary: Summary) {
    setBusy(true); setError(""); setNotice("");
    try {
      const detail = await request<Reading>(`/v1/readings/${summary.id}`);
      forgetAudio(); forgetRecording(); setReading(detail);
      const wav = detail.attempt && recordings.get(detail.attempt.id);
      if (detail.attempt && wav) setOwn({ attempt: detail.attempt.id, wav });
      setLevel(detail.level); setAccent(detail.accent);
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się otworzyć tekstu."); }
    finally { setBusy(false); }
  }

  async function remove(summary: Summary) {
    if (!window.confirm("Usunąć ten tekst wraz z wynikami czytania?")) return;
    setError("");
    try {
      await request<void>(`/v1/readings/${summary.id}`, { method: "DELETE" });
      if (reading?.id === summary.id) { setReading(undefined); forgetAudio(); forgetRecording(); }
      past.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się usunąć tekstu."); }
  }

  async function startRecording() {
    setError(""); setNotice("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Ta przeglądarka nie obsługuje nagrywania. Spróbuj w nowszej wersji Chrome, Edge, Firefox lub Safari."); return;
    }
    // Safari only lets sound processing start from the click itself, so the context is created before asking for the microphone.
    const context = liveOn && !recognitionClass() ? new AudioContext() : undefined;
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { void context?.close(); setNotice("Brak zgody na mikrofon. Zezwól na niego w przeglądarce, aby czytać na głos."); return; }
    playback.current++; player.current?.pause(); clearTimeout(hover.current); setPicked(undefined);
    discard.current = false; chunks.current = [];
    const media = new MediaRecorder(stream);
    media.ondataavailable = event => { if (event.data.size) chunks.current.push(event.data); };
    media.onstop = () => {
      stream.getTracks().forEach(track => track.stop()); clearInterval(timer.current); setRecording(false);
      stopLive();
      if (discard.current) setLive(undefined); else void check(new Blob(chunks.current, { type: media.mimeType }));
    };
    stream.getAudioTracks().forEach(track => { track.onmute = () => {
      if (media.state === "recording") setNotice("Przeglądarka wyciszyła mikrofon, więc dalsza część może się nie nagrać. Zakończ i przeczytaj tekst ponownie.");
    }; });
    recorder.current = media; media.start(); setRecording(true); setSeconds(0);
    if (reading) startLive(reading, stream, context); else void context?.close();
    let elapsed = 0;
    timer.current = setInterval(() => {
      elapsed += 1; setSeconds(elapsed);
      if (elapsed >= MAX_SECONDS && media.state === "recording") media.stop();
    }, 1000);
  }

  async function check(blob: Blob) {
    if (!reading) return;
    if (blob.size < 800) { setLive(undefined); setNotice("Nagranie jest puste. Spróbuj ponownie."); return; }
    setChecking(true);
    try {
      const wav = await blobToWav(blob);
      const result = await request<Reading>(`/v1/readings/${reading.id}/attempts`, { method: "POST", body: wav, headers: { "Content-Type": "audio/wav" } });
      if (result.attempt) keepRecording(result.attempt.id, wav);
      setReading(result); setOwn(result.attempt ? { attempt: result.attempt.id, wav } : undefined); past.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się sprawdzić czytania."); }
    finally { setChecking(false); setLive(undefined); }
  }

  const stop = (cancel = false) => { discard.current = cancel; if (recorder.current?.state === "recording") recorder.current.stop(); };
  const attempt = reading?.attempt;
  const sentences = reading?.sentences.map(sentence => ({ ...sentence,
    tokens: sentence.tokens.map(token => live ? { ...token, status: live[token.i]?.status ?? token.status, heard: live[token.i]?.heard ?? "" } : token) }));
  const wordFeedback = (token: Token) => {
    if (token.status === "mispronounced") return "Wymowa do poprawy";
    if (token.status === "wrong") return `Usłyszano: „${token.heard}”`;
    return "Nie usłyszano tego słowa";
  };
  const cursor = recording && live ? sentences?.flatMap(sentence => sentence.tokens).find(token => token.status === "idle")?.i : undefined;
  const chosen = sentences?.flatMap(sentence => sentence.tokens).find(token => token.i === picked);
  const matchClass = !live && attempt?.assessment === "pronunciation" ? "rword good" : "rword recognized";
  const unrated = !!attempt && !live && !!reading?.sentences.some(sentence => sentence.tokens.some(token => token.status === "unrated"));
  const wrongCount = attempt ? attempt.total - attempt.correct : 0;

  return <><PageHeading eyebrow="ĆWICZ WYMOWĘ NA GŁOS" title="Czytanie na głos" description="Przeczytaj tekst z własnego materiału. Najedź na czerwone słowo lub stuknij je, aby usłyszeć wzorcową wymowę."/>
    <ErrorState message={error || materials.error}/>
    {materials.loading ? <Loading/> : <div className="dictation-grid"><Card className="settings-card"><h2>Twój tekst</h2><p className="muted">Wybierz materiał, z którego powstanie fragment do przeczytania.</p>
      <form onSubmit={begin}><label>Materiał<select value={document} onChange={e => setDocument(e.target.value)} disabled={busy || recording || checking} required><option value="">Wybierz materiał</option>{ready.map(m => <option value={m.id} key={m.id}>{m.filename}</option>)}</select></label>
        <label>Poziom angielskiego<select value={level} onChange={e => setLevel(e.target.value)} disabled={busy || recording || checking}>{["A1","A2","B1","B2","C1","C2"].map(l => <option key={l}>{l}</option>)}</select></label>
        <label>Odmiana angielskiego<select value={accent} onChange={e => setAccent(e.target.value)} disabled={busy || recording || checking}><option value="gb">Brytyjski</option><option value="us">Amerykański</option></select></label>
        <Button type="submit" disabled={busy || recording || checking || !document} className="full-width">{busy ? "Przygotowujemy…" : reading ? "Nowy tekst" : "Przygotuj tekst"}<ArrowRight size={16}/></Button></form>
      {liveSource && <div className="live-toggle"><label className="live-check"><input type="checkbox" checked={liveOn} disabled={recording || checking} onChange={e => chooseLive(e.target.checked)}/>Podświetlaj słowa na żywo</label>
        <small>{liveSource === "browser" ? "Używa rozpoznawania mowy przeglądarki, więc dźwięk jest wtedy wysyłany do jej dostawcy (np. Google w Chrome). Podświetlenie na żywo pokazuje rozpoznane słowa. Wynik pojawi się po nagraniu."
          : "W trakcie czytania wysyłamy krótkie fragmenty nagrania na nasz serwer i ich nie zapisujemy. Kolory na żywo są wstępne, dokładny wynik pojawi się po nagraniu."}</small></div>}
      {ready.length === 0 && <p className="muted reading-empty">Najpierw dodaj i przetwórz materiał w zakładce Materiały.</p>}
      <div className="tip"><Mic size={20}/><p>Czytaj wyraźnie, w swoim tempie. Po nagraniu sprawdzamy brzmienie każdego słowa: czerwone warto powtórzyć. Ocena jest automatyczna i czasem się myli.</p></div></Card>
      <Card className="practice-card reading-card">
        <audio ref={player} className="sr-only"/>
        {notice && <p className="conversation-notice" role="status">{notice}</p>}
        {!reading ? <div className="conversation-idle"><p>Wybierz materiał i przygotuj tekst — potem przeczytasz go na głos.</p><div className="steps"><span>01 Czytaj</span><span>02 Sprawdź</span><span>03 Posłuchaj wzoru</span></div></div> :
        <><div className="reading-meta"><span className="badge">{reading.filename || "Materiał"}</span><span className="badge">{reading.level} · {reading.accent === "gb" ? "brytyjski" : "amerykański"}</span></div>
          <div className="reading-text" aria-label="Tekst do przeczytania">{sentences?.map(sentence => <span key={sentence.i} className={sentence.tokens.some(token => token.status === "wrong" || token.status === "missed" || token.status === "mispronounced") ? "sentence has-errors" : "sentence"}>
            {attempt && !live && <button type="button" className={sentence.has_errors ? "speak-sentence bad" : "speak-sentence"} aria-label={`Posłuchaj całego zdania ${sentence.i + 1}`} title="Posłuchaj całego zdania" onClick={() => void play(reading, `sentence=${sentence.i}`)}><Volume2 size={14}/></button>}
            {sentence.tokens.map(token => token.status === "wrong" || token.status === "missed" || token.status === "mispronounced" ?
              <button type="button" key={token.i} className="rword bad" aria-label={`${token.text} — ${wordFeedback(token)}. Posłuchaj wymowy`}
                onMouseEnter={() => intent(token)} onMouseLeave={() => clearTimeout(hover.current)} onClick={() => pick(token)}>
                {token.text}<span className="rtip" role="tooltip">{wordFeedback(token)}<small>{loadingAudio === `word=${token.i}` ? "Pobieram wymowę…" : canReplay(token) ? "Kliknij: najpierw Ty, potem wzór" : "Wymowa wzorcowa — kliknij, aby powtórzyć"}</small></span></button>
              : !live && canReplay(token) ? <button type="button" key={token.i} className={`${token.status === "ok" ? matchClass : "rword recognized"} replay`} aria-label={`${token.text} — porównaj swoją wymowę ze wzorem`} onClick={() => pick(token)}>{token.text}</button>
              : <span key={token.i} className={token.status === "unrated" ? "rword recognized" : token.status === "ok" ? matchClass : token.i === cursor ? "rword current" : "rword"}>{token.text}</span>).reduce<React.ReactNode[]>((all, node, i) => i ? [...all, " ", node] : [node], [])}
{" "}</span>)}</div>
          {chosen && !live && <div className="compare" role="group" aria-label={`Porównanie słowa ${chosen.text}`}><strong>{chosen.text}</strong>
            {canReplay(chosen) ? <><Button type="button" variant="secondary" onClick={() => void playAll(() => mine(chosen))}><Play size={15}/>Moje nagranie</Button>
              <Button type="button" variant="secondary" onClick={() => void play(reading, `word=${chosen.i}`)}><Volume2 size={15}/>{loadingAudio === `word=${chosen.i}` ? "Pobieram…" : "Wzór"}</Button>
              <Button type="button" onClick={() => pick(chosen)}><Repeat size={15}/>Porównaj</Button></>
              : <><Button type="button" variant="secondary" onClick={() => void play(reading, `word=${chosen.i}`)}><Volume2 size={15}/>{loadingAudio === `word=${chosen.i}` ? "Pobieram…" : "Wzór"}</Button><small>{own ? "Tego słowa nie znaleźliśmy w Twoim nagraniu. Odsłuchaj całość poniżej." : "Aby usłyszeć siebie, przeczytaj tekst ponownie."}</small></>}</div>}
          <div className="composer"><div className="record-row">{recording ? <><Button type="button" variant="destructive" onClick={() => stop()}><Square size={16}/>Zakończ czytanie · {seconds}s</Button><Button type="button" variant="ghost" aria-label="Anuluj nagranie" onClick={() => stop(true)}><X size={16}/></Button></> :
            <Button type="button" disabled={busy || checking} onClick={() => void startRecording()}>{attempt ? <RotateCcw size={17}/> : <Mic size={17}/>}{checking ? "Sprawdzamy…" : attempt ? "Czytaj ponownie" : "Zacznij czytać"}</Button>}
            <span className="muted record-hint" role="status">{recording ? (live ? `Czytaj na głos — słowa podświetlą się na bieżąco (maks. ${MAX_SECONDS} s)` : `Czytaj na głos (maks. ${MAX_SECONDS} s)`) : checking ? "Dokładnie sprawdzamy nagranie…" : attempt ? "" : "Naciśnij i przeczytaj cały tekst"}</span></div></div>
          {attempt && <div className="reading-result" aria-live="polite"><div className="reading-score"><strong>{Math.round(attempt.accuracy)}%</strong><span>{attempt.assessment === "pronunciation" ? "słów bez uwag do wymowy" : "rozpoznanych słów zgodnych z tekstem"} ({attempt.correct} z {attempt.total})</span></div>
            <p className="reading-legend"><span className={matchClass}>{attempt.assessment === "pronunciation" ? "dobra wymowa" : "zgodne z tekstem"}</span>{unrated && <span className="rword recognized">bez oceny wymowy</span>}<span className="rword bad-legend">do poprawy{wrongCount ? ` (${wrongCount})` : ""}</span></p>
            {attempt.assessment !== "pronunciation" && <p className="muted">Ten wynik pokazuje zgodność rozpoznanych słów z tekstem. Oceny wymowy nie udało się wykonać, więc źle wymówione słowa mogły zostać pominięte.</p>}
            {wrongCount === 0 ? <p className="no-mistakes"><Check size={15}/>{attempt.assessment === "pronunciation" ? "Nie wykryliśmy błędów wymowy." : "Wszystkie rozpoznane słowa zgadzają się z tekstem."}</p> : <p className="muted">Najedź na czerwone słowo, aby usłyszeć wymowę wzorcową. Ikona głośnika przy zdaniu odtworzy całe zdanie.</p>}
            {own?.attempt === attempt.id && <div className="own-recording"><Button type="button" variant="secondary" disabled={recording} onClick={() => void playAll(() => mine())}><Play size={15}/>Odsłuchaj całe swoje nagranie</Button>
              <Button type="button" variant="ghost" onClick={() => { playback.current++; player.current?.pause(); }}><Square size={14}/>Stop</Button>
              <small>Kliknij dowolne podświetlone słowo, aby usłyszeć najpierw siebie, a potem wzór. Nagrania nie zapisujemy: zniknie po zamknięciu lub odświeżeniu strony.</small></div>}
            {own?.attempt !== attempt.id && <div className="own-recording"><small>Tego nagrania już nie ma, bo go nie zapisujemy. Naciśnij „Czytaj ponownie”, aby odsłuchać siebie i porównać słowa ze wzorem.</small></div>}
            <details className="reading-heard"><summary>Co usłyszał program</summary><p>{attempt.transcript}</p></details></div>}
        </>}
      </Card></div>}
    {past.data?.length ? <Card className="past-card"><div className="section-heading"><h2>Ostatnie teksty</h2><BookText size={18}/></div>
      <ul className="past-list">{past.data.map(item => <li key={item.id}><div><strong>{item.preview}</strong><small>{item.filename || "Materiał"} · {new Date(item.created_at).toLocaleString("pl-PL")} · {item.attempt_count ? `najlepszy wynik ${Math.round(item.best_accuracy ?? 0)}%` : "jeszcze nieczytany"}</small></div>
        <div className="past-actions"><Button variant="secondary" disabled={busy || recording || checking} onClick={() => void open(item)}>Otwórz</Button><Button variant="ghost" disabled={busy || recording || checking} aria-label={`Usuń tekst z ${new Date(item.created_at).toLocaleDateString("pl-PL")}`} onClick={() => void remove(item)}><Trash2 size={16}/></Button></div></li>)}</ul></Card> : null}
  </>;
}
