"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, ArrowRight } from "lucide-react";
import { authClient, localMode } from "@/lib/auth";
import { apiBase } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/states";
export default function LoginPage() {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    try {
      if (localMode) {
        const response = await fetch(apiBase+"/v1/local-session", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({email}) });
        if(!response.ok) throw new Error();
        sessionStorage.setItem("lingualab-token", (await response.json()).access_token);
      } else {
        const credentials = { email, password:String(form.get("password")) };
        const result = signup ? await authClient.signUp.email({ ...credentials, name:String(form.get("name")), callbackURL:window.location.origin+"/" }) : await authClient.signIn.email(credentials);
        if (result.error) throw new Error();
        if (signup) { setNotice("Konto zostało zgłoszone do utworzenia. Sprawdź pocztę, jeśli wymagane jest potwierdzenie, a następnie zaloguj się."); setSignup(false); return; }
      }
      router.push("/"); router.refresh();
    } catch { setError("Nie udało się zalogować lub utworzyć konta. Sprawdź dane, potwierdzenie email i spróbuj ponownie."); }
    finally { setBusy(false); }
  }
  async function reset() {
    const email = (document.querySelector('[name="email"]') as HTMLInputElement)?.value;
    if (!email) { setError("Wpisz adres email w formularzu."); return; }
    setBusy(true); setError("");
    try { await authClient.requestPasswordReset({ email, redirectTo:window.location.origin+"/reset-hasla" });
      setNotice("Jeśli konto istnieje, otrzymasz instrukcję zmiany hasła."); }
    catch { setError("Nie udało się wysłać prośby. Spróbuj ponownie."); }
    finally { setBusy(false); }
  }
  return <main className="auth-page"><div className="auth-story"><Link href="/" className="brand"><BookOpen/>lingualab AI</Link><span className="eyebrow">TWÓJ MATERIAŁ. TWOJA PRZEWAGA.</span><h1>Angielski bliżej<br/>Twojego świata.</h1><p>Zamień to, co czytasz, w to, co rozumiesz.<br/>Ćwicz na własnych materiałach, każdego dnia.</p><span className="auth-decoration" aria-hidden="true">Aa<span>✦</span></span></div><section className="auth-form"><div><span className="eyebrow">LINGUALAB AI</span><h2>{localMode ? "Przestrzeń testowa" : signup ? "Zacznij po swojemu." : "Dobrze, że jesteś."}</h2><p className="muted">{localMode ? "Lokalny wybór konta testowego. Nie używaj prawdziwych danych." : "Twoje materiały i postępy czekają na Ciebie."}</p><ErrorState message={error}/><p role="status">{notice}</p><form onSubmit={submit}>{signup && <label>Imię<input name="name" autoComplete="name" required maxLength={100}/></label>}<label>Email<input name="email" type="email" required autoComplete="email" placeholder={localMode ? "uczen@example.test" : "twoj@email.pl"}/></label>{!localMode && <label>Hasło<input name="password" type="password" required minLength={8} autoComplete={signup ? "new-password" : "current-password"}/></label>}<Button type="submit" disabled={busy} className="full-width">{busy ? "Chwila…" : localMode ? "Wejdź na konto testowe" : signup ? "Utwórz konto" : "Zaloguj się"}<ArrowRight size={17}/></Button></form>{!localMode && <><button className="text-button" disabled={busy} onClick={() => { setSignup(!signup); setError(""); }}>{signup ? "Masz konto? Zaloguj się" : "Pierwsza wizyta? Utwórz konto"}</button><button className="text-button" disabled={busy} onClick={() => void reset()}>Nie pamiętasz hasła?</button></>}<p className="auth-footnote">Twoje materiały są dostępne wyłącznie na Twoim koncie.</p></div></section></main>;
}
