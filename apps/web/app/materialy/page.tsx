"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { FileText, Upload, Trash2, Headphones, RefreshCw, ArrowUpRight } from "lucide-react";
import { request, useRemote, type Material } from "@/lib/api";
import { accessToken, localMode } from "@/lib/auth";
import { PageHeading, ErrorState, Loading } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
const labels: Record<string,string> = { uploaded:"Przesłany", processing:"Przetwarzanie", ready:"Gotowy", error:"Wymaga uwagi", deleting:"Usuwanie" };
export default function MaterialsPage() {
  const { data, error, loading, reload } = useRemote<Material[]>("/v1/documents");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function process(id: string) {
    await request(`/v1/documents/${id}/process`, { method:"POST" });
  }
  async function upload(file?: File) {
    if (!file || busy) return;
    setBusy(true); setFailure(""); setMessage("Przesyłanie materiału…");
    try {
      if (!/\.(pdf|docx|pptx|txt)$/i.test(file.name)) throw new Error("Wybierz PDF, DOCX, PPTX lub TXT.");
      if (file.size > 10 * 1024 * 1024) throw new Error("Plik przekracza limit 10 MB.");
      const created = await request<Material & { upload_url:string; upload_headers:Record<string,string> }>("/v1/documents", { method:"POST", body:JSON.stringify({ filename:file.name, size_bytes:file.size }) });
      const headers = { ...created.upload_headers, ...(localMode ? { Authorization:`Bearer ${await accessToken()}` } : {}) };
      const response = await fetch(created.upload_url, { method:"PUT", headers, body:file });
      if (!response.ok) throw new Error("Nie udało się przesłać pliku. Usuń niedokończony wpis i spróbuj ponownie.");
      setMessage("Odczytywanie treści i przygotowanie materiału…"); reload();
      await process(created.id);
      setMessage("Materiał jest gotowy. Możesz rozpocząć dyktando.");
    } catch (e) { setFailure(e instanceof Error ? e.message : "Przesyłanie nie powiodło się."); setMessage(""); }
    finally { setBusy(false); reload(); if (input.current) input.current.value = ""; }
  }
  async function remove(material: Material) {
    if (!confirm(`Usunąć „${material.filename}”? Zostaną usunięte także ćwiczenia i wyniki z tego materiału.`)) return;
    setBusy(true); setFailure("");
    try { await request(`/v1/documents/${material.id}`, { method:"DELETE" }); setMessage("Materiał został usunięty."); }
    catch(e) { setFailure(e instanceof Error ? e.message : "Usuwanie nie powiodło się."); }
    finally { setBusy(false); reload(); }
  }
  async function retry(id: string) {
    setBusy(true); setFailure("");
    try { await process(id); setMessage("Materiał jest gotowy."); }
    catch(e) { setFailure(e instanceof Error ? e.message : "Przetwarzanie nie powiodło się."); }
    finally { setBusy(false); reload(); }
  }
  return <><PageHeading eyebrow="TWOJA BIBLIOTEKA" title="Wiedza zaczyna się tutaj." description="Dodaj własne materiały. My pomożemy Ci usłyszeć je po angielsku." />
    <Card className={`upload-zone ${busy ? "is-busy" : ""}`} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void upload(e.dataTransfer.files[0]); }}>
      <div className="upload-icon"><Upload size={27}/></div><h2>Przeciągnij materiał tutaj</h2><p>Notatki, prezentacja czy rozdział książki — wybór należy do Ciebie.</p>
      <input ref={input} type="file" accept=".pdf,.docx,.pptx,.txt" aria-label="Wybierz materiał" className="sr-only" disabled={busy} onChange={e => void upload(e.target.files?.[0])}/>
      <Button disabled={busy} onClick={() => input.current?.click()}><Upload size={16}/>{busy ? "Przygotowujemy materiał…" : "Wybierz plik"}</Button><small>PDF, DOCX, PPTX lub TXT · maks. 10 MB · pliki z tekstem</small>
    </Card><ErrorState message={failure || error}/><p className="status-message" role="status">{message}</p>
    <div className="section-heading"><h2>Twoje materiały <span className="count">{data?.length ?? 0}</span></h2><Button variant="ghost" onClick={reload}><RefreshCw size={15}/>Odśwież</Button></div>
    {loading ? <Loading/> : data?.length ? <div className="material-grid">{data.map(m => <Card key={m.id} className="material-card"><div className="material-top"><span className="file-icon"><FileText size={23}/></span><span className={`badge ${m.status}`}>{labels[m.status] || m.status}</span></div><h3 title={m.filename}>{m.filename}</h3><p>{(m.size_bytes/1024).toFixed(1)} KB · {new Date(m.created_at).toLocaleDateString("pl-PL")}</p>{m.error && <p className="inline-error">{m.error}</p>}<div className="material-actions">{m.status === "ready" ? <Button variant="secondary" asChild><Link href={`/dyktando?document=${m.id}`}><Headphones size={16}/>Ćwicz<ArrowUpRight size={15}/></Link></Button> : m.status === "deleting" ? <Button variant="secondary" disabled={busy} onClick={() => void remove(m)}>Ponów usuwanie</Button> : <Button variant="secondary" disabled={busy} onClick={() => void retry(m.id)}>Ponów przetwarzanie</Button>}<Button variant="ghost" disabled={busy} aria-label={`Usuń ${m.filename}`} onClick={() => void remove(m)}><Trash2 size={17}/></Button></div></Card>)}</div> : <p className="muted">Twoja biblioteka jest jeszcze pusta. Dodaj pierwszy materiał powyżej.</p>}
  </>;
}
