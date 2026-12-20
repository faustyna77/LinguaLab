---
project_id: lingualab-ai
status: blocked
provider: Vercel
url: null
revision: null
updated: 2026-12-18
---
## Prepared target
Repo: https://github.com/faustyna77/LinguaLab, lokalna gałąź master.
Dwa projekty Vercel: apps/web (Next.js) i apps/api (FastAPI/Python 3.13).
Zewnętrzne dane: Neon PostgreSQL i Neon Auth; Qdrant; prywatny bucket Cloudflare R2.
Wersja testowa, docelowo Cloudflare. Nie opublikowano zmian ani nie wykonano push.
## Missing configuration
Konto i projekty Vercel; branch/baza i endpoint Auth Neon; endpoint/API key Qdrant;
endpoint/bucket i ograniczone klucze R2; konfiguracja wybranego dostawcy AI. Brak tych zmiennych w środowisku
oraz brak lokalnego powiązania .vercel/project.json potwierdzono bez odczytywania wartości sekretów.
Budżet: maksymalnie 20 PLN/miesiąc, preferowane 0 PLN. Region wymaga ustalenia.
## Action after connection
Przedstawić konkretne projekty/region/plan/repo/branch i oczekiwane adresy do potwierdzenia.
Następnie migracje testowej bazy, zmienne, trusted origins Neon/R2, publikacja,
zewnętrzny test logowania i przepływu ćwiczenia. Do tego czasu brak deployment.md ze statusem deployed.
## Secret handling
Żadnych kluczy w czacie. Po ustaleniu projektów użyć integracji lub prywatnej karty hosta.

## Informacje użytkownika o usługach
Użytkownik potwierdził konta Vercel i Neon, bez wskazania istniejących projektów.
Nie ma jeszcze klastra Qdrant ani bucketa R2. Konta Cloudflare i Qdrant Cloud są potwierdzone przez użytkownika. Nie utworzono żadnych zewnętrznych zasobów.
Plan przygotowania: podłączyć konta i sprawdzić ich plany/wykorzystanie limitów, odczytać istniejące projekty
Vercel/Neon, wybrać najmniejsze zasoby testowe Qdrant oraz prywatny bucket R2,
następnie przedstawić konkretne zasoby i warunki do zatwierdzenia.

## Wariant AI bez OpenAI
Preferowany bezpłatny test: Workers AI na Workers Free; tekst, embeddingi i audio
obsługiwane przez adapter Cloudflare. Nie wykonano żadnych rzeczywistych wywołań.
Przed publikacją potwierdzić plan Free i brak płatnego fallbacku; R2 nadal wymaga
sprawdzenia rachunku i limitów. Together jest opcją zgodną z OpenAI, ale wymaga
zakupu kredytów i nie został wybrany jako domyślny darmowy dostawca.

## Wynik odczytu kont — 2026-12-19
Odczyt Vercel i Neon powiódł się. Na sprawdzonych kontach nie znaleziono
projektu LinguaLab. Cloudflare zwrócił HTTP 403 przy odczycie konta.
Nie utworzono zasobów. Proponowany region Neon to Frankfurt (aws-eu-central-1).
Neon służy do danych i logowania, a Qdrant do wyszukiwania wektorowego.
Wzmianka o pgvector w rozmowie była pomyłką i nie zmienia zatwierdzonego stosu.

## Zasoby utworzone za zgodą użytkownika — 2026-12-19
Vercel Hobby: lingualab-web (Next.js, apps/web) i lingualab-api (FastAPI,
apps/api). Odczyt po zapisie potwierdził oba projekty i ich ustawienia.
Neon Free: lingualab (delicate-paper-25295351), Frankfurt. Odczyt po
włączeniu logowania potwierdził Managed Better Auth na domyślnej gałęzi.
Aplikacja czeka na konfigurację Qdrant i prywatnego R2 oraz publikację.

## Podłączenie magazynów testowych
Plan wykonania: klaster lingualab-test w Qdrant Cloud, pakiet Free (free2)
w AWS eu-central-1, i prywatny bucket lingualab-test w R2, klasa Standard,
z preferencją lokalizacji w Europie. Qdrant i R2 zostaną podłączone wyłącznie
do backendu lingualab-api przez zmienne środowiskowe. CORS w R2 ograniczymy
do potwierdzonego adresu frontendu testowego.
Do wykonania potrzebne są identyfikator konta i klucz zarządzania Qdrant
oraz działający token Cloudflare. W razie wymogu aktywacji rozliczeń
zatrzymać się przed aktywacją. Nie zapisujemy sekretów w tym dokumencie.

## Wynik konfiguracji R2 i Qdrant
Cloudflare zaakceptował nowy token zarządzania. Utworzono i zweryfikowano
bucket lingualab-test w klasie Standard. Dostęp aplikacji nadal wymaga
poświadczeń S3 ograniczonych do tego bucketa. Odczyt subskrypcji zwrócił 403.
Qdrant odrzucił otrzymane poświadczenie (HTTP 401). Klaster czeka na
prawidłowy klucz Cloud Management powiązany z właściwym kontem.

## Ponowna próba Qdrant — 2026-12-20
Klucz pełny z separatorem uwierzytelnił konto 813547da-872e-423c-9b7a-713724804a84.
Lista klastrów była pusta. Pakiet free2 jest dostępny w AWS eu-central-1.
Utworzenie lingualab-test zostało odrzucone przez Qdrant z komunikatem
„Payment details missing or outdated”. Nie utworzono klastra.

## Qdrant po aktualizacji danych rozliczeniowych — 2026-12-20
Utworzono lingualab-test w pakiecie Free (free2), AWS Frankfurt.
Id klastra: ca52053e-8326-4b70-892f-9dc10c300682.
Zapytanie do /collections z kluczem bazy zwróciło 200. W Vercel Preview
projektu lingualab-api zapisano i sprawdzono obecność QDRANT_URL i QDRANT_API_KEY.
Bucket R2 nadal wymaga poprawnych kluczy S3. Nie opublikowano aplikacji.

## Wdrożenie testowe Vercel — 2026-12-20
Środowisko testowe: Production projektów Vercel Hobby (stałe adresy *.vercel.app).
- Web: https://lingualab-web.vercel.app (projekt lingualab-web, apps/web)
- API: https://lingualab-api.vercel.app (projekt lingualab-api, apps/api)
Zmienne środowiskowe ustawione dla Production i Preview. Neon: migracje 001–002
zastosowane na bazie neondb; zaufana domena Neon Auth: lingualab-web.vercel.app.
R2: CORS bucketu lingualab-test ograniczony do adresu web (PUT/GET/HEAD).
Token Cloudflare Workers AI (ważny 90 dni) zapisany jako sekret CLOUDFLARE_API_TOKEN.

Poprawki znalezione podczas testu na żywo:
1. Vercel instaluje zależności z pyproject.toml — dodano dependencies (brakowało PyJWT).
2. Frontend wysyłał session.token (nieprzezroczysty); backend wymaga JWT z /api/auth/token.
3. Gemma 4 (model rozumujący) zwracała pustą treść — domyślny model tekstowy to
   @cf/mistralai/mistral-small-3.1-24b-instruct. Llama 3.1 8B jest wycofana (2026-11-20).

Test end-to-end (API + Workers AI + Qdrant + R2 + Neon): rejestracja, sesja, JWT,
upload przez podpisany URL R2, przetwarzanie, dyktando, audio WAV, ocena, historia,
usunięcie dokumentów — PASS. Konto testowe lingualab-smoke-*@example.com pozostaje w Neon Auth.
Niesprawdzone: odtwarzanie audio w przeglądarce i pełny przepływ w UI (tylko API/curl).
