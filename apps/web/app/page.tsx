"use client";
import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Target, Upload, Sparkles, ArrowUpRight, Languages } from "lucide-react";
import { useRemote, type Dashboard, type Result } from "@/lib/api";
import { PageHeading, ErrorState, Loading, Empty } from "@/components/states";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
export default function DashboardPage() {
  const dashboard = useRemote<Dashboard>("/v1/dashboard");
  const history = useRemote<Result[]>("/v1/history");
  const stats = dashboard.data;
  return <><PageHeading eyebrow="DOBRZE CIĘ WIDZIEĆ" title="Twój angielski, krok po kroku." description="Ucz się z materiałów, które mają dla Ciebie znaczenie." action={<Button variant="secondary" asChild><Link href="/materialy"><Upload size={17} />Dodaj materiał</Link></Button>} />
    <section className="hero"><div className="hero-content"><span className="hero-tag"><Sparkles size={14} />NAUKA DOPASOWANA DO CIEBIE</span><h2>Zamień wiedzę<br />w swobodny angielski.</h2><p>Twoje notatki, prezentacje i dokumenty.<br />Nowy sposób, żeby naprawdę je usłyszeć.</p><Button asChild><Link href="/dyktando">Rozpocznij dyktando<ArrowRight size={18} /></Link></Button></div><div className="hero-art" aria-hidden="true"><div className="art-orbit"/><div className="art-paper"><span className="paper-label">YOUR KNOWLEDGE</span><div className="paper-line"/><div className="paper-line short"/><div className="paper-line"/><div className="art-sound">{[18,32,49,26,63,38,51,24,40,18].map((h,i) => <i key={i} style={{height:h}} />)}</div><span className="paper-foot">Listen. Learn. Grow.</span></div><span className="art-bubble"><Headphones size={24} /></span><span className="art-star">✦</span></div></section>
    <ErrorState message={dashboard.error || history.error} />
    {dashboard.loading ? <Loading /> : stats && <div className="stats-grid">{[
      { label:"Twoje materiały", value:stats.documents, icon:BookOpen, note:"Twoja biblioteka wiedzy" },
      { label:"Ukończone dyktanda", value:stats.exercises, icon:Headphones, note:"Każda próba to krok dalej" },
      { label:"Średnia trafność", value:stats.average_accuracy === null ? "—" : `${stats.average_accuracy}%`, icon:Target, note:stats.exercises ? "Na podstawie Twoich odpowiedzi" : "Pojawi się po pierwszym ćwiczeniu" }
    ].map(({label,value,icon:Icon,note}) => <Card key={label} className="stat"><div className="stat-top"><span>{label}</span><Icon size={20} /></div><strong>{value}</strong><p>{note}</p></Card>)}</div>}
    {stats?.vocab && stats.vocab.total > 0 && <Card className="vocab-reminder"><span className="row-icon"><Languages size={19}/></span><span><strong>{stats.vocab.due > 0 ? `${stats.vocab.due} słówek czeka na powtórkę` : "Wszystkie słówka są na bieżąco"}</strong><small>{stats.vocab.learned} z {stats.vocab.total} opanowanych</small></span><Link href="/slowka?tab=practice" className="button secondary">{stats.vocab.due > 0 ? "Powtórz teraz" : "Ćwicz więcej"}</Link></Card>}
    <div className="dashboard-grid"><Card><div className="section-heading"><h2>Ostatnie ćwiczenia</h2><Link href="/historia">Cała historia<ArrowUpRight size={16}/></Link></div>{history.data?.length ? history.data.slice(0,4).map(r => <Link className="result-row" href="/historia" key={r.id}><span className="row-icon"><Headphones size={19}/></span><span><strong>{r.filename}</strong><small>{r.level} · {new Date(r.created_at).toLocaleDateString("pl-PL")}</small></span><span className="score-badge">{r.accuracy}%</span></Link>) : !history.loading && <Empty title="Tutaj zacznie się Twoja historia">Pierwsze dyktando czeka. Dodaj materiał i zrób pierwszy krok.</Empty>}</Card>
    <Card><div className="section-heading"><h2>Warto przećwiczyć</h2><Target size={19}/></div>{stats?.frequent_mistakes.length ? <div className="mistakes">{stats.frequent_mistakes.map(m => <div key={m.word}><strong>{m.word}</strong><span>{m.count} ×</span></div>)}</div> : <div className="gentle-empty"><span>✦</span><h3>Miejsce na małe odkrycia</h3><p>Po ćwiczeniach zobaczysz tu słowa, do których warto wrócić.</p></div>}</Card></div>
  </>;
}
