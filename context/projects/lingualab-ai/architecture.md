---
project_id: lingualab-ai
status: planned
updated: 2026-12-18
---
# Architektura
Przeglądarka → Next.js (UI i proxy Neon Auth) → FastAPI (JWT i autoryzacja)
→ Neon PostgreSQL (dokumenty, fragmenty, ćwiczenia i próby).
FastAPI → Qdrant (wektory z filtrem właściciela), R2 (prywatne obiekty), OpenAI (AI).
Przeglądarka otrzymuje krótkotrwałe URL do uploadu R2 i odtwarza audio z autoryzowanego API.

## Moduły backendu
config i auth; modele i repozytorium SQL; walidacja/ekstrakcja;
adapter storage; adapter vector; adapter AI; scoring; routery dokumentów i dyktand.
Warstwa domenowa nie wymaga płatnych usług. Adaptery lokalne uruchamiane tylko jawnie.

## Bezpieczeństwo i spójność
Żądanie nie wybiera owner_id — pochodzi on wyłącznie ze zweryfikowanego tokenu.
Nieznany i cudzy zasób zwracają 404. Upload używa losowego klucza pod prefiksem właściciela.
Wielkość, typ i struktura sprawdzane po pobraniu z limitowanego strumienia.
Przetwarzanie jest ponawialne; status ready dopiero po zapisie fragmentów i wektorów.
Przy usunięciu dokument jest od razu niedostępny dla nowych ćwiczeń; porządki R2/Qdrant
mogą być ponowione. Wzorzec ćwiczenia nie jest częścią publicznego schematu odpowiedzi.

## Frontend component structure
app/layout.tsx: polski dokument i szkielet nawigacji.
app/page.tsx: pulpit; app/materialy/page.tsx: biblioteka;
app/dyktando/page.tsx: ustawienia, odtwarzacz i wynik;
app/historia/page.tsx: historia i szczegóły.
app/logowanie/page.tsx: formularz konta.
components/: shell, UI button/card, stany; lib/: klient API i Neon Auth.

## Migracja Cloudflare
Konfiguracja Vercel jest adapterem wdrożenia, nie logiką domeny. R2 działa już w MVP.
Przed migracją sprawdzić Next.js/OpenNext, biblioteki parserów i dostępność pakietów Python;
jeśli nie są zgodne, wybrać Cloudflare Containers lub osobny worker ekstrakcji.
Nie jest to ukończone wdrożenie Cloudflare.
