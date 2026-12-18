---
project_id: lingualab-ai
status: verified
scope: local-mvp
updated: 2026-12-18
---
## Commands and results
- Backend lint: `ruff check lingualab tests` — PASS.
- `python -m pytest -q` z TEST_DATABASE_URL (osobny PostgreSQL) i TEST_QDRANT_URL
  (osobny proces Qdrant): 61 passed. Bez płatnych wywołań.
- Frontend `npm run lint`, `npm run build`, `npm run typecheck`: PASS.
- Docker Compose: web i API zbudowane; API i PostgreSQL healthy.
- Playwright Chromium desktop i emulacja telefonu: 4 passed.
- Migrator na pustej osobnej bazie zastosował 001/002; ponowienie bez zmian i błędów.
- `scripts/check-workflow.py`: 7 podstawowych artefaktów PASS.
- `git diff --check`: PASS.

## Acceptance-criteria evidence
- Dwa konta: test_full_flow_and_isolation blokuje cudze przetwarzanie, usuwanie,
  submit i audio; listy i historia izolowane.
- Wzorzec ukryty: API nie zwraca referencji w new_dictation; E2E sprawdza brak
  zdania na stronie przed submit i obecność po submit.
- Formaty: TXT, DOCX, PPTX i tekstowy PDF sprawdzone; PDF bez tekstu odrzucony;
  archiwum o nadmiernym rozmiarze i uszkodzone pliki odrzucone.
- WER i trafność: testy wyrównania, wstawień/pominięć/zamian, powtórzeń, pustych
  odpowiedzi, interpunkcji, apostrofów i możliwych literówek.
- Ponowny submit zachowuje wynik; zmiana odpowiedzi po ocenie daje 409.
- Awaria wyjaśnień AI zachowuje ocenę; awaria ekstrakcji pozwala ponowić.
- Usuwanie po awarii R2 pozostaje w stanie deleting i można je ponowić.
- Qdrant: rzeczywisty adapter i zewnętrzny lokalny serwer; filtrowanie po obu polach.
- R2: podpisane URL ograniczone do klucza i 300 s, bounded read i delete przez
  kontrakt SDK S3 (Stubber). Nie jest to rzeczywisty test konta R2.
- Neon JWT: EdDSA z poprawnym podpisem, odrzucenie złego podpisu/aud/iss/exp/sub;
  test lokalnego weryfikatora, bez rzeczywistego logowania w Neon.

## UI evidence
Testy E2E na komputerze i telefonie: lokalne konto → pusty pulpit → upload → ready →
audio z załadowanymi metadanymi → odpowiedź → 100% → historia → usunięcie.
Sprawdzono także błędny format pliku i komunikat 503. Brak poziomego przewijania
na testowanym widoku mobilnym. Zrzuty pulpitu w .local/e2e (ignorowane przez Git);
widok desktop przejrzany wizualnie. Nie wykonano formalnego audytu WCAG.

Pierwszy przebieg E2E wykrył niejednoznaczne selektory testów (link „Ćwicz”
i announcer Next.js o roli alert). Poprawiono selektory; kolejny pełny przebieg: 4/4 PASS.

## Defects or blockers
Brak podłączonych projektów Vercel, Neon Auth/DB, Qdrant Cloud, R2 i wybranego dostawcy AI.
OpenAI nie jest już wymagane.
Realne logowanie, R2 oraz płatne AI nie są zweryfikowane; lokalnych wyników nie
przedstawiamy jako dowodu działania zewnętrznego wdrożenia.
Obecny adapter TTS /audio/speech wymaga migracji przed 2027-01-06 według dokumentacji OpenAI;
szczegóły w README. Lokalna synteza eSpeak działa niezależnie.
Realtime voice i migracja aplikacji na Cloudflare pozostają dalszym etapem.

## Deployment readiness
Lokalne MVP zweryfikowane. Konfiguracje Vercel oraz instrukcje są przygotowane,
ale nie uruchomiono publikacji. Potrzebne konkretne projekty, region, limit kosztów,
bezpieczne połączenie usług i potwierdzenie konkretnego celu. Po wdrożeniu wymagany
rzeczywisty smoke test zewnętrznego logowania, uploadu, dyktanda i usuwania.

## Zmiana zakresu wymagająca ponownej weryfikacji
Limit 20 PLN/miesiąc, preferowane zero opłat. Zrealizowano adaptery Cloudflare Workers AI
i OpenAI-compatible (np. Together) bez automatycznego fallbacku. Poprzednie dowody
pozostają historyczne do czasu zakończenia nowych testów.

## Weryfikacja rozszerzenia dostawców AI
61 testów backendu PASS z PostgreSQL i Qdrant. Nowe kontrakty HTTP testowane przez
MockTransport: Cloudflare tekst/embeddingi/WAV, wybór akcentu, Together-compatible chat,
embeddingi bez parametru dimensions i speech z jawnym głosem. Testy blokują niewłaściwe
wymiary/wektory, brak konfiguracji oraz ujawnianie komunikatów dostawcy; 402/429/403/503
nie tworzą klienta OpenAI ani nie wybierają innej usługi. Jawne reindex zachowuje próby.
Pełna regresja E2E: 4 passed (desktop i telefon); frontend bez zmian, poprzedni
lint/typecheck/build pozostają aktualne. Wszystkie wywołania AI w testach były lokalne lub
przechwycone przez mock HTTP — nie wykonano płatnych ani rzeczywistych wywołań Cloudflare/Together.
