import { AlertCircle, BookOpen } from "lucide-react";
import Link from "next/link";
import { Button } from "./ui/button";
export function ErrorState({ message }: { message: string }) {
  return message ? <div className="error-box" role="alert"><AlertCircle size={18} />{message}</div> : null;
}
export function Loading() { return <div role="status" aria-label="Ładowanie" className="skeleton-grid">{[1,2,3].map(i => <div key={i} className="skeleton" />)}<span className="sr-only">Ładowanie…</span></div>; }
export function Empty({ title = "Zacznij od własnych materiałów", children }: { title?: string; children?: React.ReactNode }) {
  return <div className="empty"><div className="empty-icon"><BookOpen size={28} /></div><h3>{title}</h3><p>{children || "Dodaj dokument, a potem zamień jego treść w ćwiczenie angielskiego."}</p><Button asChild><Link href="/materialy">Dodaj materiał</Link></Button></div>;
}
export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
