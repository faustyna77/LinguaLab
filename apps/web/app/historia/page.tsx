"use client";
import { Headphones, ChevronDown } from "lucide-react";
import { useRemote, type Result } from "@/lib/api";
import { PageHeading, ErrorState, Loading, Empty } from "@/components/states";
import { Card } from "@/components/ui/card";
import { ExerciseResult } from "@/components/result";
export default function HistoryPage() {
  const { data, error, loading } = useRemote<Result[]>("/v1/history");
  return <><PageHeading eyebrow="KAŻDA PRÓBA MA ZNACZENIE" title="Zobacz, jak daleko jesteś." description="Wracaj do ćwiczeń, zauważaj postępy i utrwalaj to, co nowe."/><ErrorState message={error}/>{loading ? <Loading/> : !data?.length ? <Card><Empty title="Twoje pierwsze ćwiczenie jest przed Tobą">Po ukończeniu dyktanda znajdziesz tutaj odpowiedź, ocenę i wskazówki.</Empty></Card> : <div className="history-list">{data.map(r => <Card key={r.id}><details><summary><span className="row-icon"><Headphones size={20}/></span><span><strong>{r.filename}</strong><small>{new Date(r.created_at).toLocaleString("pl-PL")} · {r.level}</small></span><span className="score-badge">{r.accuracy}%</span><ChevronDown size={18}/></summary><ExerciseResult result={r}/></details></Card>)}</div>}</>;
}
