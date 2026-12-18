---
project_id: lingualab-ai
status: stack-selected
updated: 2026-12-18
---
## Product constraints
Osobne konta, prywatne materiały, backendowe klucze, mock AI i późniejsza migracja hostingu.
## Selected stack
Next.js App Router, React, TypeScript, Tailwind i komponenty w stylu shadcn/ui w apps/web.
Python FastAPI w apps/api, SQLAlchemy + migracje SQL, PostgreSQL w Neon.
Qdrant do embeddingów, managed Neon Auth do logowania, Cloudflare R2 przez API S3.
Docker do lokalnego środowiska; wersje zależności utrwalane w lockfile.
## Data, auth, and integrations
Neon JWT: EdDSA, JWKS, kontrola iss/aud/exp/sub. Żądania API wymagają tożsamości,
a właściciel zasobu jest sprawdzany po stronie serwera. Qdrant zawsze z filtrem owner_id
oraz document_id. Klucze usług nie trafiają do klienta. Pliki w prywatnym bucket R2,
krótkie presigned URL do uploadu; backend weryfikuje zapisany obiekt przed przetworzeniem.
AI przez adaptery: Cloudflare Workers AI, zgodne z OpenAI (np. Together) i opcjonalnie OpenAI; tekst, embeddingi i audio. Lokalnie deterministyczny mock, jawnie oznaczony.
## Quality strategy
Pytest: scoring, parsery, JWT, izolacja dwóch kont, retry oraz ukrycie wzorca.
Testy integracyjne: PostgreSQL, Qdrant i magazyn S3 lokalnie. Frontend: lint,
TypeScript, build i testy Playwright bez korzystania z płatnego AI.
GitHub Actions dla repozytorium origin na GitHub. Testy usług zewnętrznych wymagają konfiguracji.
## Deployment target
Najpierw Vercel test (web i API); docelowo Cloudflare. Nie wykonujemy jeszcze publikacji.
Neon, Qdrant i R2 są usługami zewnętrznymi. Limit wydatków: 20 PLN/miesiąc, preferowane zero. Region i nazwy projektów nieustalone.
Brak zgody na automatyczne tworzenie płatnych usług. Dokładny deploy do zatwierdzenia po weryfikacji.
## Operational constraints
Wersja początkowa: limit 10 MiB na plik i 100 dokumentów/konto, konfigurowalny w środowisku.
Limit rozpakowania archiwów, liczby stron/znaków i czasu przetwarzania. Bez OCR.
Przetwarzanie w ramach jawnego żądania, bez nietrwałych zadań w tle w funkcjach Vercel.
Przy większych dokumentach potrzebny trwały worker/kolejka; nie deklarujemy ich wdrożenia.
Neon przez pooled connection URL; małe pule per instancja. Brak trwałego stanu w pamięci funkcji.
Kompatybilność parserów Python z Cloudflare Workers wymaga osobnego sprawdzenia przed migracją.
## Alternatives rejected
Supabase zastąpiony zgodnie z decyzją użytkownika. Pgvector nie jest wybranym indeksem;
Qdrant jest zatwierdzony. Nie zastępujemy nim relacyjnej bazy wyników.
## Open technical questions
Połączenia z potwierdzonymi kontami usług, region i domena wymagane przed wdrożeniem.
Modele AI konfigurowalne; brak płatnych wywołań w weryfikacji lokalnej.

## Aktualizacja kosztów i dostawców AI
Użytkownik potwierdził konta Cloudflare i Qdrant Cloud. Limit całkowity: 20 PLN/miesiąc,
preferencja 0 PLN. Użytkownik dopuszcza innych dostawców niż OpenAI, np. Together.
Dodajemy adapter Cloudflare Workers AI oraz zgodny z OpenAI dla Together/innych usług.
To nie jest zgoda na zakup kredytów, plan Paid ani przekroczenie limitu.
Wybór końcowej konfiguracji zewnętrznej pozostaje przed wdrożeniem.
Rekomendowany test: Workers Free; po wyczerpaniu limitu przerwanie działania, bez
automatycznego przełączania na płatne API. Koszty konta i plan trzeba sprawdzić
przed pierwszym rzeczywistym wywołaniem. Limit 20 PLN nie jest automatycznie
wyegzekwowany przez aplikację dla rachunków wielu dostawców.
