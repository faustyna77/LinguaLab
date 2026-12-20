"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, X, Volume2, RotateCcw, Trash2, Sparkles, ArrowRight, Layers, ListChecks, TextCursorInput, Languages } from "lucide-react";
import { request, apiBase, useRemote, type Material } from "@/lib/api";
import { accessToken } from "@/lib/auth";
import { PageHeading, ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Item = { id: string; term: string; translation: string; example: string; example_pl: string; box: number; learned: boolean; due: boolean; correct_count: number; wrong_count: number };
type Counts = { total: number; due: number; learned: number };
type Mode = "flashcards" | "quiz" | "cloze" | "translate";
type Direction = "en-pl" | "pl-en";
type Exercise = { id: string; mode: Mode; direction: Direction; prompt: string; answer?: string; example?: string; example_pl?: string; options?: string[]; hint?: string; hint_pl?: string; focus?: string; due: boolean };
type Verdict = { correct: boolean; expected?: string; close?: boolean; score?: number; feedback?: string; better?: string; example: string; example_pl: string };
const modes: { id: Mode; label: string; text: string; Icon: typeof Layers }[] = [
  { id: "flashcards", label: "Fiszki", text: "Odwróć kartę i oceń, czy znasz słówko.", Icon: Layers },
  { id: "quiz", label: "Quiz", text: "Wybierz poprawne tłumaczenie spośród 4.", Icon: ListChecks },
  { id: "cloze", label: "Uzupełnianie luk", text: "Wpisz brakujące słowo w zdaniu.", Icon: TextCursorInput },
  { id: "translate", label: "Tłumaczenie zdań", text: "Przetłumacz zdanie ze słówkiem z materiału.", Icon: Languages },
];
const boxLabel = (item: Item) => item.learned ? "opanowane" : item.box === 0 && !item.correct_count ? "nowe" : "uczysz się";

function VocabularyPage() {
  const params = useSearchParams();
  const [tab, setTab] = useState<"list" | "practice">(params.get("tab") === "practice" ? "practice" : "list");
  const materials = useRemote<Material[]>("/v1/documents");
  const list = useRemote<{ items: Item[] } & Counts>("/v1/vocab");
  const [document, setDocument] = useState("");
  const [count, setCount] = useState(12);
  const [level, setLevel] = useState("B1");
  const [mode, setMode] = useState<Mode>("flashcards");
  const [direction, setDirection] = useState<Direction | "mixed">("mixed");
  const [size, setSize] = useState(10);
  const [accent, setAccent] = useState("gb");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [verdict, setVerdict] = useState<Verdict>();
  const [typed, setTyped] = useState("");
  const [finished, setFinished] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const audioUrl = useRef("");
  const ready = materials.data?.filter(m => m.status === "ready") || [];
  const current = exercises[index];
  const running = exercises.length > 0 && !finished;

  useEffect(() => () => { if (audioUrl.current) URL.revokeObjectURL(audioUrl.current); }, []);

  async function extract(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const result = await request<{ created: Item[]; requested: number }>("/v1/vocab/extract", { method: "POST",
        body: JSON.stringify({ document_id: document || ready[0]?.id, count, level }) });
      setNotice(result.created.length ? `Dodano ${result.created.length} nowych słówek.` : "Nie znaleziono nowych słówek w tym materiale. Spróbuj innego dokumentu.");
      list.reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się dodać słówek."); }
    finally { setBusy(false); }
  }

  async function remove(item: Item) {
    setError("");
    try { await request<void>(`/v1/vocab/${item.id}`, { method: "DELETE" }); list.reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Nie udało się usunąć słówka."); }
  }

  async function speak(id: string) {
    try {
      const response = await fetch(`${apiBase}/v1/vocab/${id}/audio?accent=${accent}`, { headers: { Authorization: `Bearer ${await accessToken()}` } });
      if (!response.ok || !player.current) throw new Error("audio");
      const url = URL.createObjectURL(await response.blob());
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
      audioUrl.current = url; player.current.src = url; await player.current.play();
    } catch { setNotice("Nie udało się odtworzyć wymowy."); }
  }

  async function start(e?: React.FormEvent) {
    e?.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const result = await request<{ exercises: Exercise[] }>("/v1/vocab/session", { method: "POST",
        body: JSON.stringify({ mode, direction, limit: size, document_id: source || null }) });
      setExercises(result.exercises); setIndex(0); setResults([]); setRevealed(false); setVerdict(undefined); setTyped(""); setFinished(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Nie udało się rozpocząć ćwiczenia."); }
    finally { setBusy(false); }
  }

  function advance(correct: boolean) {
    setResults(value => [...value, correct]); setRevealed(false); setVerdict(undefined); setTyped("");
    if (index + 1 >= exercises.length) { setFinished(true); list.reload(); } else setIndex(index + 1);
  }

  async function rate(known: boolean) {
    if (!current) return;
    setBusy(true); setError("");
    try { await request(`/v1/vocab/${current.id}/review`, { method: "POST", body: JSON.stringify({ known }) }); advance(known); }
    catch (e) { setError(e instanceof Error ? e.message : "Nie udało się zapisać odpowiedzi."); }
    finally { setBusy(false); }
  }

  async function check(answer: string) {
    if (!current || verdict) return;
    setBusy(true); setError("");
    try { setVerdict(await request<Verdict>(`/v1/vocab/${current.id}/answer`, { method: "POST",
      body: JSON.stringify({ mode: current.mode, direction: current.direction, answer }) })); }
    catch (e) { setError(e instanceof Error ? e.message : "Nie udało się sprawdzić odpowiedzi."); }
    finally { setBusy(false); }
  }

  const score = results.filter(Boolean).length;
  const data = list.data;
  return <><PageHeading eyebrow="UCZ SIĘ SŁÓWEK Z WŁASNYCH MATERIAŁÓW" title="Słówka i fiszki" description="AI wybiera słówka z Twoich dokumentów, a powtórki wracają wtedy, gdy trzeba."/>
    <ErrorState message={error || list.error || materials.error}/>
    <audio ref={player} className="sr-only"/>
    <div className="tab-bar" role="tablist" aria-label="Sekcje słówek">{(["list", "practice"] as const).map(id => <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "tab active" : "tab"} onClick={() => setTab(id)}>{id === "list" ? "Moje słówka" : "Ćwicz"}{id === "practice" && data?.due ? <span className="count">{data.due}</span> : null}</button>)}</div>
    {list.loading ? <Loading/> : tab === "list" ? <div className="dictation-grid"><Card className="settings-card"><h2>Dodaj słówka</h2><p className="muted">AI wybierze je z wybranego materiału.</p>
      {!ready.length ? <p className="muted">Najpierw dodaj i przetwórz materiał w zakładce Materiały.</p> : <form onSubmit={extract}><label>Materiał<select value={document} onChange={e => setDocument(e.target.value)} disabled={busy}><option value="">Pierwszy gotowy ({ready[0].filename})</option>{ready.map(m => <option value={m.id} key={m.id}>{m.filename}</option>)}</select></label>
        <label>Liczba słówek<select value={count} onChange={e => setCount(Number(e.target.value))} disabled={busy}>{[8, 12, 16, 20].map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Poziom<select value={level} onChange={e => setLevel(e.target.value)} disabled={busy}>{["A1","A2","B1","B2","C1","C2"].map(l => <option key={l}>{l}</option>)}</select></label>
        <Button type="submit" disabled={busy} className="full-width"><Sparkles size={16}/>{busy ? "Wybieramy słówka…" : "Wybierz słówka z materiału"}</Button></form>}
      {notice && <p className="conversation-notice" role="status">{notice}</p>}</Card>
      <Card><div className="vocab-stats"><div><strong>{data?.total ?? 0}</strong><span>wszystkich</span></div><div><strong>{data?.due ?? 0}</strong><span>do powtórki</span></div><div><strong>{data?.learned ?? 0}</strong><span>opanowanych</span></div></div>
        {data?.items.length ? <ul className="vocab-list">{data.items.map(item => <li key={item.id}><div className="vocab-main"><strong>{item.term}</strong><span>{item.translation}</span><small>{item.example}</small></div><span className={`badge ${item.learned ? "ready" : ""}`}>{boxLabel(item)}</span><Button variant="ghost" aria-label={`Odtwórz wymowę: ${item.term}`} onClick={() => void speak(item.id)}><Volume2 size={16}/></Button><Button variant="ghost" aria-label={`Usuń słówko ${item.term}`} onClick={() => void remove(item)}><Trash2 size={16}/></Button></li>)}</ul>
          : <div className="gentle-empty"><span>✦</span><h3>Twoja lista jest jeszcze pusta</h3><p>Wybierz materiał po lewej, a AI zaproponuje słówka do nauki.</p></div>}</Card></div>
    : <div className="dictation-grid"><Card className="settings-card"><h2>Twoje ćwiczenie</h2><p className="muted">{data?.due ? `${data.due} słówek czeka na powtórkę.` : "Brak zaległych powtórek — możesz poćwiczyć dodatkowo."}</p>
      <form onSubmit={start}><fieldset className="mode-field"><legend>Rodzaj ćwiczenia</legend>{modes.map(({ id, label, text, Icon }) => <label key={id} className={mode === id ? "mode-option selected" : "mode-option"}><input type="radio" name="mode" checked={mode === id} onChange={() => setMode(id)} disabled={busy}/><Icon size={18}/><span><strong>{label}</strong><small>{text}</small></span></label>)}</fieldset>
        {mode !== "cloze" && <label>Kierunek<select value={direction} onChange={e => setDirection(e.target.value as Direction | "mixed")} disabled={busy}><option value="mixed">Oba kierunki</option><option value="en-pl">Angielski → polski</option><option value="pl-en">Polski → angielski</option></select></label>}
        <label>Zakres<select value={source} onChange={e => setSource(e.target.value)} disabled={busy}><option value="">Wszystkie słówka</option>{ready.map(m => <option value={m.id} key={m.id}>{m.filename}</option>)}</select></label>
        <label>Liczba pytań<select value={size} onChange={e => setSize(Number(e.target.value))} disabled={busy}>{[5, 10, 15, 20].map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Wymowa<select value={accent} onChange={e => setAccent(e.target.value)}><option value="gb">Brytyjska</option><option value="us">Amerykańska</option></select></label>
        <Button type="submit" disabled={busy || !data?.total} className="full-width">{running ? "Zacznij od nowa" : "Rozpocznij"}<ArrowRight size={16}/></Button></form>
        {!data?.total && <p className="muted">Najpierw dodaj słówka w zakładce „Moje słówka”.</p>}</Card>
      <Card className="practice-card">{finished ? <div className="vocab-summary"><h2>Gotowe!</h2><p className="vocab-score">{score} / {results.length}</p><p className="muted">{score === results.length ? "Bezbłędnie — słówka wędrują do dalszych powtórek." : "Błędne słówka wrócą do powtórki wcześniej."}</p><div className="steps"><Button onClick={() => void start()}><RotateCcw size={16}/>Ćwicz ponownie</Button><Button variant="secondary" onClick={() => { setExercises([]); setFinished(false); }}>Zakończ</Button></div></div>
      : !current ? <div className="practice-idle"><span className="empty-icon"><Layers size={34}/></span><h2>Chwila z fiszkami.</h2><p>Wybierz rodzaj ćwiczenia i zacznij.<br/>Powtórki wracają w odstępach: 1, 3, 7 i 14 dni.</p></div>
      : <div className="exercise" key={current.id + index}><div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={index}><span style={{ width: `${(index / exercises.length) * 100}%` }}/></div><div className="section-heading"><h2>{modes.find(m => m.id === current.mode)?.label}</h2><span className="badge">{index + 1} / {exercises.length}</span></div>
        {current.mode === "flashcards" && <><button type="button" className={revealed ? "flashcard flipped" : "flashcard"} onClick={() => setRevealed(!revealed)} aria-label={revealed ? "Ukryj odpowiedź" : "Pokaż odpowiedź"}><small>{current.direction === "en-pl" ? "English" : "Polski"}</small><strong>{current.prompt}</strong>{revealed && <><span className="flash-answer">{current.answer}</span><em>{current.example}</em><em className="muted">{current.example_pl}</em></>}{!revealed && <small>Kliknij, aby odwrócić</small>}</button>
          <div className="exercise-actions"><Button variant="ghost" aria-label="Odtwórz wymowę" onClick={() => void speak(current.id)}><Volume2 size={17}/></Button>{revealed ? <><Button variant="destructive" disabled={busy} onClick={() => void rate(false)}><X size={16}/>Nie znam</Button><Button disabled={busy} onClick={() => void rate(true)}><Check size={16}/>Znam</Button></> : <Button variant="secondary" onClick={() => setRevealed(true)}>Pokaż odpowiedź</Button>}</div></>}
        {current.mode === "quiz" && <><p className="exercise-prompt">{current.prompt}</p><div className="quiz-options" role="group" aria-label="Odpowiedzi">{current.options?.map(option => <button key={option} type="button" disabled={busy || !!verdict} className={verdict ? (option === verdict.expected ? "quiz-option right" : option === typed ? "quiz-option wrong" : "quiz-option") : "quiz-option"} onClick={() => { setTyped(option); void check(option); }}>{option}</button>)}</div></>}
        {(current.mode === "cloze" || current.mode === "translate") && <><p className="exercise-prompt">{current.prompt}</p>{current.mode === "cloze" && <p className="muted">Podpowiedź: {current.hint}</p>}{current.mode === "translate" && <p className="muted">Przetłumacz na {current.direction === "pl-en" ? "angielski" : "polski"}. Słówko do użycia: <strong>{current.focus}</strong></p>}
          <form onSubmit={e => { e.preventDefault(); if (typed.trim()) void check(typed.trim()); }}>{current.mode === "cloze" ? <label>Brakujące słowo<input value={typed} onChange={e => setTyped(e.target.value)} maxLength={80} disabled={busy || !!verdict} autoComplete="off" autoCapitalize="none"/></label> : <label>Twoje tłumaczenie<textarea value={typed} onChange={e => setTyped(e.target.value)} maxLength={500} rows={3} disabled={busy || !!verdict}/></label>}{!verdict && <Button type="submit" disabled={busy || !typed.trim()}><Check size={16}/>{busy ? "Sprawdzamy…" : "Sprawdź"}</Button>}</form></>}
        {verdict && <div className={verdict.correct ? "verdict right" : "verdict wrong"} role="status"><strong>{verdict.correct ? (verdict.close ? "Dobrze (drobna literówka)!" : "Dobrze!") : "Jeszcze nie."}</strong>
          {verdict.score !== undefined && <p>Ocena: {verdict.score}/100. {verdict.feedback}</p>}{!verdict.correct && verdict.expected && <p>Poprawnie: <b>{verdict.expected}</b></p>}{verdict.better && verdict.score !== undefined && <p>Przykładowe tłumaczenie: <b>{verdict.better}</b></p>}<p className="muted">{verdict.example}<br/>{verdict.example_pl}</p>
          <div className="exercise-actions"><Button variant="ghost" aria-label="Odtwórz wymowę" onClick={() => void speak(current.id)}><Volume2 size={17}/></Button><Button onClick={() => advance(verdict.correct)}>{index + 1 >= exercises.length ? "Zakończ" : "Dalej"}<ArrowRight size={16}/></Button></div></div>}
      </div>}</Card></div>}
  </>;
}
export default function Page() { return <Suspense fallback={<Loading/>}><VocabularyPage/></Suspense>; }
