"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
const dismissedKey = "lingualab-install-dismissed";
const never = () => () => {};

/** Registers the service worker (production builds only, so development hot reload is never cached). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

const installedSnapshot = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const iosSnapshot = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent);

/** Offers to install the app: a real prompt where the browser allows it, a short how-to on iPhone and iPad. */
export function InstallPrompt() {
  const installed = useSyncExternalStore(never, installedSnapshot, () => true);
  const ios = useSyncExternalStore(never, iosSnapshot, () => false);
  const [event, setEvent] = useState<InstallEvent>();
  const [accepted, setAccepted] = useState(false);
  const [dismissed, setDismissed] = useState(() => { try { return localStorage.getItem(dismissedKey) === "1"; } catch { return false; } });
  useEffect(() => {
    const capture = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    const done = () => setEvent(undefined);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    return () => { window.removeEventListener("beforeinstallprompt", capture); window.removeEventListener("appinstalled", done); };
  }, []);
  if (installed || dismissed || accepted || (!event && !ios)) return null;
  const close = () => { setDismissed(true); try { localStorage.setItem(dismissedKey, "1"); } catch { /* optional */ } };
  async function install() {
    if (!event) return;
    await event.prompt();
    const choice = await event.userChoice.catch(() => undefined);
    setEvent(undefined);
    if (choice?.outcome === "accepted") setAccepted(true);
  }
  return <aside className="install-banner" aria-label="Instalacja aplikacji">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/icons/icon-192.png" alt="" width={40} height={40}/>
    <div><strong>Zainstaluj LinguaLab</strong>
      {event ? <p>Dodaj aplikację do ekranu głównego, aby otwierać ją jak zwykłą aplikację.</p>
        : <p>Stuknij <Share size={14} aria-label="Udostępnij"/> w Safari, a potem „Do ekranu początkowego”.</p>}</div>
    {event && <Button type="button" onClick={() => void install()}><Download size={15}/>Zainstaluj</Button>}
    <button type="button" className="install-close" aria-label="Zamknij podpowiedź instalacji" onClick={close}><X size={16}/></button>
  </aside>;
}
