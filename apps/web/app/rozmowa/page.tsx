"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Square, Send, Volume2, Play, Trash2, MessageCircle, ArrowRight, Check, X } from "lucide-react";
import { request, apiBase, useRemote, type Material } from "@/lib/api";
import { accessToken } from "@/lib/auth";
import { blobToWav } from "@/lib/wav";
import { Avatar, looks, type AvatarState } from "@/components/avatar";
import { PageHeading, ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Correction = { original: string; better: string; explanation: string };
type Turn = { position: number; transcript: string; corrected: string; corrections: Correction[]; reply: string; created_at: string };
type Conversation = { id: string; voice?: string | null; greeting: string; filename: string | null; level: string; accent: string; language: string; created_at: string; turns?: Turn[] };
type Summary = Conversation & { turn_count: number };
type Voice = { id: string; label: string; accent: string; gender: string; description: string };
const prefsKey = "lingualab-conversation-prefs";
function loadPrefs(): { look?: string; voices?: Record<string, string> } {
  try { return JSON.parse(localStorage.getItem(prefsKey) || "{}"); } catch { return {}; }
}
const MAX_SECONDS = 60;
const status: Record<AvatarState, string> = { idle: "Gotowa do rozmowy", listening: "Słucham…", thinking: "Myślę…", speaking: "Mówię…" };

export default function ConversationPage() {
  const materials = useRemote<Material[]>("/v1/documents");
  const past = useRemote<Summary[]>("/v1/conversations");
  const [document, setDocument] = useState("");
  const [level, setLevel] = useState("B1");
  const [accent, setAccent] = useState("gb");
  const [language, setLanguage] = useState("pl");
  const [lookId, setLookId] = useState(looks[0].id);
  const [voices, setVoices] = useState<Record<string, string>>({});
  const voiceList = useRemote<{ provider: string; voices: Voice[] }>("/v1/voices");
  const [conversation, setConversation] = useState<Conversation>();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [phase, setPhase] = useState<AvatarState>("idle");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const player = useRef<HTMLAudioElement>(null);
  const audioUrl = useRef("");
  const recorder = useRef<MediaRecorder | undefined>(undefined);
  const chunks = useRef<Blob[]>([]);
  const discard = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const log = useRef<HTMLDivElement>(null);
  const ready = materials.data?.filter(m => m.status === "ready") || [];
  const look = looks.find(l => l.id === lookId) || looks[0];
  const accentVoices = voiceList.data?.voices.filter(v => v.accent === accent) || [];
  const voice = accentVoices.find(v => v.id === voices[accent])?.id || "";
  function sample() {
    if (!voice || !player.current) return;
    setNotice(""); player.current.src = `/voice-samples/${voice}.wav`;
    void player.current.play().catch(() => setNotice("Nie udało się odtworzyć próbki głosu."));
  }

  useEffect(() => { const saved = loadPrefs(); if (saved.look) setLookId(saved.look); if (saved.voices) setVoices(saved.voices); }, []);
  useEffect(() => { try { localStorage.setItem(prefsKey, JSON.stringify({ look: lookId, voices })); } catch { /* preferences are optional */ } }, [lookId, voices]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [turns, conversation]);
  useEffect(() => () => {
    discard.current = true; clearInterval(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
  }, []);

  async function speak(id: string, position: number) {
    setNotice(""); setPhase("thinking");
    try {
      const response = await fetch(`${apiBase}/v1/conversations/${id}/turns/${position}/audio`, { headers: { Authorization: `Bearer ${await accessToken()}` } });
      if (!response.ok) throw new Error("audio");
      const url = URL.createObjectURL(await response.blob());
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      audioUrl.current = url;
      const element = player.current;
      if (!element) return;
      element.src = url;
      await element.play();
    } catch {
      setPhase("idle");
      setNotice("Nie udało się odtworzyć głosu. Użyj przycisku głośnika przy wiadomości.");
    }
  }

  async function begin(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setNotice(""); setTurns([]); setConversation(undefined);
    try {
      const created = await request<Conversation>("/v1/conversations", { method: "POST",
        body: JSON.stringify({ document_id: document || null, level, accent, language, voice: voice || null }) });
      setConversation(created); past.reload(); void speak(created.id, 0);
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się rozpocząć rozmowy."); }
    finally { setBusy(false); }
  }

  async function resume(summary: Summary) {
    setBusy(true); setError(""); setNotice("");
    try {
      const detail = await request<Conversation>(`/v1/conversations/${summary.id}`);
      setConversation(detail); setTurns(detail.turns || []); setLevel(detail.level); setAccent(detail.accent); setLanguage(detail.language);
      if (detail.voice) setVoices(value => ({ ...value, [detail.accent]: detail.voice as string }));
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się otworzyć rozmowy."); }
    finally { setBusy(false); }
  }

  async function remove(summary: Summary) {
    if (!window.confirm("Usunąć tę rozmowę wraz z poprawkami?")) return;
    setError("");
    try {
      await request<void>(`/v1/conversations/${summary.id}`, { method: "DELETE" });
      if (conversation?.id === summary.id) { setConversation(undefined); setTurns([]); setPhase("idle"); }
      past.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się usunąć rozmowy."); }
  }

  async function send(body: BodyInit, contentType: string) {
    if (!conversation) return;
    setBusy(true); setError(""); setNotice(""); setPhase("thinking");
    try {
      const turn = await request<Turn>(`/v1/conversations/${conversation.id}/turns`, { method: "POST", body, headers: { "Content-Type": contentType } });
      setTurns(value => [...value, turn]); past.reload(); void speak(conversation.id, turn.position);
    } catch (e) { setPhase("idle"); setError(e instanceof Error ? e.message : "Nie udało się wysłać wypowiedzi."); }
    finally { setBusy(false); }
  }

  async function sendText(e: React.FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText(""); player.current?.pause();
    await send(JSON.stringify({ text: value }), "application/json");
  }

  async function startRecording() {
    setError(""); setNotice("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Ta przeglądarka nie obsługuje nagrywania. Możesz pisać do avatara."); return;
    }
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { setNotice("Brak zgody na mikrofon. Zezwól na niego w przeglądarce albo pisz do avatara."); return; }
    player.current?.pause();
    discard.current = false; chunks.current = [];
    const media = new MediaRecorder(stream);
    media.ondataavailable = event => { if (event.data.size) chunks.current.push(event.data); };
    media.onstop = () => {
      stream.getTracks().forEach(track => track.stop()); clearInterval(timer.current); setRecording(false);
      if (discard.current) { setPhase("idle"); return; }
      void sendRecording(new Blob(chunks.current, { type: media.mimeType }));
    };
    recorder.current = media; media.start(); setRecording(true); setPhase("listening"); setSeconds(0);
    let elapsed = 0;
    timer.current = setInterval(() => {
      elapsed += 1; setSeconds(elapsed);
      if (elapsed >= MAX_SECONDS && media.state === "recording") media.stop();
    }, 1000);
  }

  async function sendRecording(blob: Blob) {
    if (blob.size < 800) { setPhase("idle"); setNotice("Nagranie jest puste. Spróbuj ponownie."); return; }
    setBusy(true); setPhase("thinking");
    let wav: Blob;
    try { wav = await blobToWav(blob); }
    catch { setBusy(false); setPhase("idle"); setError("Nie udało się przetworzyć nagrania. Spróbuj ponownie lub napisz wiadomość."); return; }
    await send(wav, "audio/wav");
  }

  const stop = (cancel = false) => { discard.current = cancel; if (recorder.current?.state === "recording") recorder.current.stop(); };

  return <><PageHeading eyebrow="MÓW ŚMIAŁO, POPRAWIAJ NA BIEŻĄCO" title="Rozmowa z avatarem AI" description="Porozmawiaj po angielsku, a avatar odpowie głosem i pokaże, co poprawić."/>
    <ErrorState message={error || materials.error}/>
    {materials.loading ? <Loading/> : <div className="dictation-grid"><Card className="settings-card"><h2>Twoja rozmowa</h2><p className="muted">Dopasuj ją do siebie.</p>
      <form onSubmit={begin}><label>Temat rozmowy<select value={document} onChange={e => setDocument(e.target.value)} disabled={busy || recording}><option value="">Swobodna rozmowa</option>{ready.map(m => <option value={m.id} key={m.id}>Materiał: {m.filename}</option>)}</select></label>
        <label>Poziom angielskiego<select value={level} onChange={e => setLevel(e.target.value)} disabled={busy || recording}>{["A1","A2","B1","B2","C1","C2"].map(l => <option key={l}>{l}</option>)}</select></label>
        <label>Odmiana angielskiego<select value={accent} onChange={e => setAccent(e.target.value)} disabled={busy || recording}><option value="gb">Brytyjski</option><option value="us">Amerykański</option></select></label>
        {accentVoices.length > 0 && <div className="field-group"><label htmlFor="voice">Głos avatara</label><span className="voice-row"><select id="voice" value={voice} onChange={e => setVoices(value => ({ ...value, [accent]: e.target.value }))} disabled={busy || recording}><option value="">Domyślny</option>{accentVoices.map(v => <option value={v.id} key={v.id}>{v.label} · {v.gender === "female" ? "kobiecy" : "męski"}, {v.description}</option>)}</select><Button type="button" variant="secondary" aria-label="Posłuchaj próbki głosu" disabled={!voice || busy || recording} onClick={sample}><Play size={15}/></Button></span></div>}
        <fieldset className="look-field"><legend>Wygląd avatara</legend><div className="look-picker" role="radiogroup" aria-label="Wygląd avatara">{looks.map(l => <label key={l.id} className="look-option"><input type="radio" name="look" value={l.id} checked={l.id === lookId} onChange={() => setLookId(l.id)}/><Avatar state="idle" look={l}/><small>{l.label}</small></label>)}</div></fieldset>
        <label>Język wyjaśnień<select value={language} onChange={e => setLanguage(e.target.value)} disabled={busy || recording}><option value="pl">Polski</option><option value="en">English</option></select></label>
        <Button type="submit" disabled={busy || recording} className="full-width">{busy && !conversation ? "Przygotowujemy…" : conversation ? "Nowa rozmowa" : "Rozpocznij rozmowę"}<ArrowRight size={16}/></Button></form>
      <div className="tip"><Mic size={20}/><p>Naciśnij mikrofon, powiedz zdanie i zakończ nagrywanie. Jeśli wolisz, możesz też pisać.</p></div></Card>
      <Card className="practice-card conversation-card"><div className="avatar-stage"><Avatar state={phase} look={look}/><p className="avatar-status" role="status" aria-live="polite">{conversation ? status[phase] : "Rozpocznij rozmowę, aby się przywitać"}</p></div>
        <audio ref={player} className="sr-only" onPlaying={() => setPhase("speaking")} onEnded={() => setPhase("idle")} onPause={() => setPhase(p => p === "speaking" ? "idle" : p)} onError={() => setPhase("idle")}/>
        {notice && <p className="conversation-notice" role="status">{notice}</p>}
        {!conversation ? <div className="conversation-idle"><p>Avatar przywita się głosem, a potem poprawi Twoje zdania.</p><div className="steps"><span>01 Mów</span><span>02 Słuchaj</span><span>03 Popraw</span></div></div> :
        <><div className="conversation-log" ref={log} aria-live="polite" aria-label="Przebieg rozmowy">
          <div className="bubble tutor"><span className="bubble-who">Avatar</span><p>{conversation.greeting}</p><button type="button" className="speak-button" aria-label="Odtwórz powitanie" onClick={() => void speak(conversation.id, 0)}><Volume2 size={15}/></button></div>
          {turns.map(turn => <div key={turn.position} className="turn">
            <div className="bubble student"><span className="bubble-who">Ty</span><p>{turn.transcript}</p></div>
            {turn.corrections.length ? <div className="correction-card"><strong>Jak powiedzieć naturalniej</strong><p className="corrected">{turn.corrected}</p><ul>{turn.corrections.map((c, i) => <li key={i}><span className="was">{c.original}</span> → <span className="better">{c.better}</span><small>{c.explanation}</small></li>)}</ul></div>
              : <p className="no-mistakes"><Check size={15}/>Brak błędów — świetnie!</p>}
            <div className="bubble tutor"><span className="bubble-who">Avatar</span><p>{turn.reply}</p><button type="button" className="speak-button" aria-label={`Odtwórz odpowiedź ${turn.position}`} onClick={() => void speak(conversation.id, turn.position)}><Volume2 size={15}/></button></div>
          </div>)}
          {busy && phase === "thinking" && <p className="muted typing">Avatar przygotowuje odpowiedź…</p>}
        </div>
        <div className="composer"><div className="record-row">{recording ? <><Button type="button" variant="destructive" onClick={() => stop()}><Square size={16}/>Zakończ nagranie · {seconds}s</Button><Button type="button" variant="ghost" aria-label="Anuluj nagranie" onClick={() => stop(true)}><X size={16}/></Button></> :
          <Button type="button" disabled={busy} onClick={() => void startRecording()}><Mic size={17}/>Nagraj wypowiedź</Button>}<span className="muted record-hint">{recording ? `Mów wyraźnie (maks. ${MAX_SECONDS} s)` : "lub napisz poniżej"}</span></div>
          <form className="text-row" onSubmit={sendText}><label className="sr-only" htmlFor="message">Twoja wiadomość</label><input id="message" value={text} maxLength={1000} onChange={e => setText(e.target.value)} placeholder="Napisz po angielsku…" disabled={busy || recording} autoComplete="off"/><Button type="submit" disabled={busy || recording || !text.trim()}><Send size={16}/>Wyślij</Button></form></div></>}
      </Card></div>}
    {past.data?.length ? <Card className="past-card"><div className="section-heading"><h2>Ostatnie rozmowy</h2><MessageCircle size={18}/></div>
      <ul className="past-list">{past.data.map(item => <li key={item.id}><div><strong>{item.filename || "Swobodna rozmowa"}</strong><small>{new Date(item.created_at).toLocaleString("pl-PL")} · {item.turn_count} wypowiedzi · {item.level}</small></div>
        <div className="past-actions"><Button variant="secondary" disabled={busy || recording} onClick={() => void resume(item)}>Otwórz</Button><Button variant="ghost" disabled={busy || recording} aria-label={`Usuń rozmowę z ${new Date(item.created_at).toLocaleDateString("pl-PL")}`} onClick={() => void remove(item)}><Trash2 size={16}/></Button></div></li>)}</ul></Card> : null}
  </>;
}
