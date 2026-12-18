"use client";
import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/states";
export default function ResetPassword() {
  const [error,setError] = useState("");
  const [done,setDone] = useState(false);
  const [busy,setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    const password=String(new FormData(e.currentTarget).get("password"));
    const token=new URLSearchParams(window.location.search).get("token");
    if(!token) { setError("Link zmiany hasła jest nieprawidłowy."); setBusy(false); return; }
    try { const result=await authClient.resetPassword({ newPassword:password, token }); if(result.error) throw new Error(); setDone(true); }
    catch { setError("Nie udało się zmienić hasła. Poproś o nowy link."); }
    finally { setBusy(false); }
  }
  return <main className="reset-page"><section className="card"><h1>Nowe hasło</h1><ErrorState message={error}/>{done ? <p role="status">Hasło zostało zmienione.</p> : <form onSubmit={submit}><label>Hasło<input name="password" type="password" minLength={8} required autoComplete="new-password"/></label><Button disabled={busy}>Zapisz hasło</Button></form>}<Link href="/logowanie">Wróć do logowania</Link></section></main>;
}
