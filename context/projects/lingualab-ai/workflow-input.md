---
project_id: lingualab-ai
status: execution-authorized
updated: 2026-12-18
---

# Faustyna workflow input

## Source

guided-interview; wymagania w README.md; brak URL inspiracyjnego.
Odpowiedzi: interview.md. Dokument wejściowy dla lokalnego wykonania; deploy wymaga osobnej konfiguracji.

## Product and user

LinguaLab AI: nauka angielskiego z własnych materiałów edukacyjnych.
Wielu użytkowników z osobnymi kontami i prywatnymi zasobami.
Dotychczasowe alternatywy i ich koszt: brak informacji.

## MVP

Pierwszy kompletny przepływ wynikający z README:
rejestracja/logowanie → przesłanie dokumentu → ekstrakcja i fragmentacja →
wybór materiału i CEFR → wygenerowanie dyktanda → odsłuch →
wpisanie odpowiedzi → ocena z wyjaśnieniem → zapis i historia.

PDF, DOCX, PPTX i TXT; kontekst z fragmentów dokumentów.
Tekst wzorcowy niedostępny przed oddaniem odpowiedzi, także w odpowiedziach API.
Ocena algorytmiczna: wyrównanie słów, WER i trafność; wyjaśnienia AI po polsku lub angielsku.
Uwierzytelnianie, izolacja użytkowników, limity, walidacja i usuwanie dokumentów.
Pulpit oparty na rzeczywistych danych; mock AI do testów lokalnych.
Rozmowy głosowe realtime są dalszą fazą po dokumentach i dyktandach.

## Design

Potwierdzone: polski interfejs, jasny motyw; pulpit, materiały, dyktando, historia;
rozmowa AI później. Szczegóły zatwierdzone w design-brief.md.

## Technical foundation

Zatwierdzono: Next.js, React, TypeScript, Tailwind i shadcn/ui; FastAPI;
Neon PostgreSQL + managed Neon Auth; Qdrant; prywatne pliki Cloudflare R2;
Cloudflare Workers AI / dostawca zgodny z OpenAI (OpenAI opcjonalne) oraz jawne mock AI. Vercel do testów, Cloudflare jako docelowy hosting.
Szczegóły techniczne i bramki jakości: technical-foundation.md.
Szczegółowe widoki oraz bootstrap w apps/web, apps/api i db zatwierdzone.

## Autopilot scope

scope: through-deploy
Cel użytkownika: aplikacja z wdrożeniem.
Wykonuj lokalnie bootstrap i fazy implementacji kolejno, z testami.
Zatrzymaj się przed zewnętrznym wdrożeniem, jeśli brakuje konfiguracji lub zgody na konkretny cel.

## Execution authorization

bootstrap: yes
implementation: yes
Podstawa: prośba użytkownika o użycie workflowu do implementacji i wybór aplikacji z wdrożeniem.
workspace: /home/t3factory/LinguaLab
provider: Vercel
environment: test
auto_deploy: no
Zewnętrzne wdrożenie po przygotowaniu i weryfikacji oraz potwierdzeniu konkretnego celu.
Nie zakładaj nowych płatnych usług ani tworzenia projektów w zewnętrznych kontach.

## Open questions and constraints

Dostęp do projektów usług, region i domena wymagane przed zewnętrznym deployem; budżet 20 PLN, preferowane 0.
Nie są wymagane do lokalnych testów adapterów. Nie podano dodatkowego terminu.
Sekrety wyłącznie przez bezpieczny mechanizm hosta; nigdy w artefaktach lub czacie.

## Aktualizacja użytkownika — budżet i AI
Potwierdzono konta Cloudflare i Qdrant Cloud. Brak klastra i bucketa.
Limit 20 PLN/miesiąc, najlepiej 0 PLN. Inni dostawcy AI dopuszczeni, np. Together.
Wykonanie lokalne adapterów Cloudflare i kompatybilnego API; zewnętrzne wywołania,
zakup kredytów i przejście na Paid nie są domyślnie autoryzowane.
