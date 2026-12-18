"use client";
import { useEffect, useRef, useState } from "react";
import { Headphones, ArrowRight, RotateCcw, Check } from "lucide-react";
import { request, apiBase, useRemote, type Material, type Result } from "@/lib/api";
import { accessToken } from "@/lib/auth";
import { PageHeading, ErrorState, Loading, Empty } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ExerciseResult } from "@/components/result";
type Exercise = { id:string; ai_mode:string };
export default function DictationPage() {
  const materials = useRemote<Material[]>("/v1/documents");
  const [document, setDocument] = useState("");
  const [level, setLevel] = useState("B1");
  const [accent, setAccent] = useState("gb");
  const [language, setLanguage] = useState("pl");
  const [exercise, setExercise] = useState<Exercise>();
  const [audio, setAudio] = useState("");
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const player = useRef<HTMLAudioElement>(null);
  const ready = materials.data?.filter(m => m.status === "ready") || [];
  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio); }, [audio]);
  async function loadAudio(id: string) {
    const response = await fetch(`${apiBase}/v1/dictations/${id}/audio`, { headers:{ Authorization:`Bearer ${await accessToken()}` } });
    if (!response.ok) throw new Error("Nie udało się przygotować audio. Spróbuj ponownie.");
    setAudio(URL.createObjectURL(await response.blob()));
  }
  async function start(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setResult(undefined); setAnswer(""); setAudio("");
    try {
      const selected = document || new URLSearchParams(window.location.search).get("document") || ready[0]?.id;
      const created = await request<Exercise>("/v1/dictations", { method:"POST", body:JSON.stringify({ document_id:selected, level, accent, language }) });
      setExercise(created); await loadAudio(created.id);
    } catch(e) { setError(e instanceof Error ? e.message : "Nie udało się rozpocząć ćwiczenia."); }
    finally { setBusy(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); if (!exercise) return;
    setBusy(true); setError("");
    try { setResult(await request<Result>(`/v1/dictations/${exercise.id}/submit`, { method:"POST", body:JSON.stringify({ answer }) })); }
    catch(e) { setError(e instanceof Error ? e.message : "Nie udało się zapisać odpowiedzi."); }
    finally { setBusy(false); }
  }
  return <><PageHeading eyebrow="SŁUCHAJ UWAŻNIE, UCZ SIĘ SKUTECZNIE" title="Usłysz. Zapisz. Zrozum." description="Ćwicz angielski w kontekście swoich materiałów, w swoim tempie."/><ErrorState message={error || materials.error}/>
    {materials.loading ? <Loading/> : !ready.length ? <Card><Empty title="Dyktando potrzebuje materiału">Dodaj dokument i poczekaj, aż będzie gotowy do ćwiczeń.</Empty></Card> : <div className="dictation-grid"><Card className="settings-card"><h2>Twoje ćwiczenie</h2><p className="muted">Dopasuj je do siebie.</p><form onSubmit={start}><label>Materiał<select value={document} onChange={e => setDocument(e.target.value)} disabled={busy || !!exercise && !result}><option value="">Wybierz materiał (domyślnie pierwszy)</option>{ready.map(m => <option value={m.id} key={m.id}>{m.filename}</option>)}</select></label><label>Poziom angielskiego<select value={level} onChange={e => setLevel(e.target.value)} disabled={busy}>{["A1","A2","B1","B2","C1","C2"].map(l => <option key={l}>{l}</option>)}</select></label><label>Odmiana angielskiego<select value={accent} onChange={e => setAccent(e.target.value)} disabled={busy}><option value="gb">Brytyjski</option><option value="us">Amerykański</option></select></label><label>Język wskazówek<select value={language} onChange={e => setLanguage(e.target.value)} disabled={busy}><option value="pl">Polski</option><option value="en">English</option></select></label><Button disabled={busy} type="submit" className="full-width">{busy ? "Przygotowujemy…" : exercise ? "Nowe dyktando" : "Przygotuj dyktando"}<ArrowRight size={16}/></Button></form><div className="tip"><Headphones size={20}/><p>Najpierw posłuchaj całego zdania. Możesz odtworzyć je tyle razy, ile potrzebujesz.</p></div></Card>
    <Card className="practice-card">{!exercise ? <div className="practice-idle"><span className="empty-icon"><Headphones size={34}/></span><h2>Chwila skupienia dla Ciebie.</h2><p>Wybierz materiał i rozpocznij.<br/>Zdanie zobaczysz po wysłaniu odpowiedzi.</p><div className="steps"><span>01 Posłuchaj</span><span>02 Zapisz</span><span>03 Sprawdź</span></div></div> : <><div className="section-heading"><h2>Twoje dyktando</h2><span className="badge ready">{result ? "Ukończone" : "W trakcie"}</span></div>{exercise.ai_mode === "mock" && <p className="muted">Tryb testowy: zdanie pochodzi wprost z materiału; poziom CEFR nie jest adaptowany.</p>}<div className="audio-box">{audio ? <><audio ref={player} src={audio} controls aria-label="Odsłuchaj zdanie"/><div className="audio-controls"><Button type="button" variant="ghost" onClick={() => { if (player.current) { player.current.currentTime=0; void player.current.play().catch(() => setError("Uruchom audio przyciskiem odtwarzania.")); } }}><RotateCcw size={15}/>Powtórz</Button><label>Szybkość<select defaultValue="1" onChange={e => { if(player.current) player.current.playbackRate=Number(e.target.value); }}><option value="0.75">0,75×</option><option value="1">1×</option><option value="1.25">1,25×</option></select></label></div></> : <Button variant="secondary" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await loadAudio(exercise.id); } catch { setError("Audio jest niedostępne. Ponów próbę."); } finally { setBusy(false); } }}>Przygotuj audio ponownie</Button>}<small>Głos został wygenerowany przez AI lub lokalny syntezator mowy.</small></div>{result ? <ExerciseResult result={result}/> : <form onSubmit={submit}><label>Co słyszysz?<textarea value={answer} maxLength={4000} onChange={e => setAnswer(e.target.value)} placeholder="Zapisz zdanie po angielsku…" rows={5} disabled={busy}/></label><div className="answer-footer"><span>Wzorzec pozostaje ukryty do sprawdzenia.</span><Button disabled={busy || !audio} type="submit"><Check size={17}/>{busy ? "Sprawdzamy…" : "Sprawdź odpowiedź"}</Button></div></form>}</>}</Card></div>}
  </>;
}
