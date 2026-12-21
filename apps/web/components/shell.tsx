"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, LayoutDashboard, Files, Headphones, MessageCircle, BookText, Languages, History, LogOut, ArrowUpRight, Sparkles } from "lucide-react";
import { authClient, localMode } from "@/lib/auth";
const items = [{ href: "/", label: "Pulpit", Icon: LayoutDashboard }, { href: "/materialy", label: "Materiały", Icon: Files },
  { href: "/dyktando", label: "Dyktando", Icon: Headphones },
  { href: "/rozmowa", label: "Rozmowa", Icon: MessageCircle }, { href: "/czytanie", label: "Czytanie", Icon: BookText }, { href: "/slowka", label: "Słówka", Icon: Languages }, { href: "/historia", label: "Historia", Icon: History }];
export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  if (path === "/logowanie" || path === "/reset-hasla") return <>{children}</>;
  async function logout() {
    sessionStorage.removeItem("lingualab-token");
    try { if (!localMode) await authClient.signOut(); } finally { router.push("/logowanie"); router.refresh(); }
  }
  return <div className="app-shell">
    <a className="skip-link" href="#content">Przejdź do treści</a>
    <aside className="sidebar">
      <Link href="/" className="brand"><span className="brand-mark"><BookOpen size={24} /></span><span>lingualab<span className="brand-ai">AI</span></span></Link>
      <div className="nav-caption">TWOJA PRZESTRZEŃ NAUKI</div>
      <nav aria-label="Główna nawigacja">{items.map(({ href, label, Icon }) => <Link key={href} href={href} className={path === href ? "nav-link active" : "nav-link"} aria-current={path === href ? "page" : undefined}><Icon size={20} />{label}</Link>)}</nav>
      <div className="sidebar-note"><Sparkles size={20} /><strong>Twoje materiały.<br />Twój angielski.</strong><p>Małe kroki, które budują pewność siebie.</p><Link href="/dyktando">Zacznij ćwiczyć <ArrowUpRight size={16} /></Link></div>
      <button className="logout" onClick={logout}><LogOut size={18} />Wyloguj się</button>
    </aside>
    <div className="workspace"><header className="topbar"><span>Przestrzeń do nauki</span><span className="private-badge"><span />Prywatne materiały</span></header>
      {localMode && <div className="test-banner" role="status">Tryb lokalny · konta testowe i AI bez płatnych wywołań</div>}
      <main id="content" className="main-content">{children}</main><footer>LinguaLab AI <span>Ucz się po swojemu.</span></footer>
    </div>
  </div>;
}
