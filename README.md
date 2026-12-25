# LinguaLab AI

Nauka angielskiego z własnych materiałów. Polski interfejs, prywatne konta,
PDF/DOCX/PPTX/TXT, dyktanda, ocena słowo po słowie i historia nauki.

## Wybrana architektura

- `apps/web`: Next.js, React, TypeScript, Tailwind, komponenty shadcn/ui.
- `apps/api`: FastAPI, SQLAlchemy, walidacja Neon JWT i adaptery usług.
- **Neon PostgreSQL**: dokumenty, fragmenty, ćwiczenia i wyniki.
- **Neon Auth**: zarządzane konta i sesje; backend sprawdza podpis EdDSA oraz iss/aud/exp/sub.
- **Qdrant**: wyszukiwanie fragmentów po embeddingach, filtrowane po koncie i dokumencie.
- **Cloudflare R2**: prywatne pliki, upload przez krótkotrwałe URL.
- **AI**: Cloudflare Workers AI, dostawcy zgodni z OpenAI (np. Together) lub opcjonalnie OpenAI;
  osobny wybór dla tekstu, embeddingów i syntezy mowy. Brak automatycznego fallbacku.

Pierwszy cel wdrożenia to **Vercel (test)**, późniejszy hosting to **Cloudflare**.
Rozmowy głosowe realtime są kolejnym etapem, po dokumentach i dyktandach.
Nie są jeszcze zaimplementowane.

## Uruchomienie lokalne bez płatnych usług

Wymagany Docker z Compose. Node.js i Python na hoście nie są potrzebne.

```bash
docker compose up --build -d
```

Aplikacja: http://localhost:3000, API: http://localhost:8000/docs.
Na ekranie logowania wybierz adres testowy, np. `uczen@example.test`.
To **lokalny wybór tożsamości testowej**, nie uwierzytelnianie hasłem.
Inny adres oznacza osobne konto z własnymi danymi. Nie wpisuj prawdziwych danych.
API odrzuca ten tryb na Vercel i poza środowiskiem local/test.

Compose uruchamia PostgreSQL, Qdrant, API i frontend. Pliki lokalne trafiają do wolumenu.
Mock AI bierze zdanie bezpośrednio z dokumentu, używa deterministycznych embeddingów
oraz lokalnej syntezy eSpeak NG. Ten tryb **nie dostosowuje zdań do CEFR**;
CEFR jest realizowany przez rzeczywisty adapter AI. W interfejsie widać oznaczenie testu.
Nie używamy przykładowych wyników jako danych użytkownika.

```bash
docker compose down
```

Dane pozostają w wolumenach. `down -v` usuwa je bezpowrotnie.
Porty 3000/8000 są wystawione wyłącznie na lokalnym interfejsie.

## Testy

```bash
# Testy domeny i API; nie wywołują płatnego AI.
docker compose run --rm api python -m pytest -q

# Lint backendu
docker compose run --rm api ruff check lingualab tests

# Integracje z osobną bazą testową (utwórz raz; nie używaj bazy aplikacji)
docker compose exec postgres createdb -U lingualab lingualab_test
docker compose run --rm \
  -e TEST_DATABASE_URL=postgresql+psycopg://lingualab:local-development-only@postgres/lingualab_test \
  -e TEST_QDRANT_URL=http://qdrant:6333 \
  api python -m pytest -q

# Frontend (Node 22 i npm albo kontener)
cd apps/web
npm ci
npm run lint
npm run build
npm run typecheck

# Pełny przepływ desktop/mobile, przy działającym Compose
npx playwright install --with-deps chromium
npm run test:e2e
```

Wariant bez Node na hoście, z katalogu `apps/web`:

```bash
docker build -t lingualab-browser-tests -f Dockerfile.test .
docker run --rm --network host --ipc=host lingualab-browser-tests
```

Testy integracji niszczą i odtwarzają tabele w `TEST_DATABASE_URL`.
Zmienna musi wskazywać **osobną bazę testową**. Testy R2 sprawdzają podpisane URL,
limit odczytu i kontrakt S3 przez Stubber; nie są dowodem połączenia z kontem R2.
GitHub Actions zawiera backend, integracje i frontend/E2E.

## Konfiguracja rzeczywistych usług

Backend: skopiuj `.env.example` do `apps/api/.env`, uzupełnij lokalnie lub w panelu hostingu.
Frontend: `apps/web/.env.example` do `apps/web/.env.local`.
Nie zapisuj plików z sekretami w Git. Pola `NEXT_PUBLIC_*` trafiają do przeglądarki;
nie wolno umieszczać w nich kluczy usług ani połączenia z bazą.

1. Neon: osobny branch/baza testowa, pooled `DATABASE_URL`, włączony Neon Auth.
   Ustaw `NEON_AUTH_BASE_URL` w obu aplikacjach, a w web również losowy
   `NEON_AUTH_COOKIE_SECRET` (minimum 32 znaki). Dodaj adres aplikacji do trusted origins
   w Neon Auth; skonfiguruj weryfikację email i reset hasła.
2. Qdrant: HTTPS URL, backendowy API key i oddzielna kolekcja dla wybranego modelu
   embeddingów. `VECTOR_DIMENSIONS` musi odpowiadać kolekcji i modelowi.
   Kolekcje mock mają oddzielny sufiks `_mock`; nie mieszaj embeddingów różnych modeli.
3. R2: prywatny bucket i ograniczony do niego klucz S3. Endpoint:
   `https://<account-id>.r2.cloudflarestorage.com`. CORS bucketa: wyłącznie origin frontendu,
   metoda PUT, nagłówek Content-Type. Bez publicznego dostępu do plików.
4. AI: rekomendowany wariant testowy w `.env.example` to Cloudflare Workers AI,
   bez wymogu klucza OpenAI. Ustaw `CLOUDFLARE_ACCOUNT_ID` i backendowy token z uprawnieniami
   do Workers AI. **Przed pierwszym wywołaniem potwierdź Workers Free**: na tym planie
   wyczerpanie limitu zatrzymuje wywołania. Na planie Paid przekroczenie darmowego limitu
   może być płatne. Aplikacja nie przełącza planu i nie wybiera drugiego dostawcy po błędzie.
   Domyślnie: Gemma 4 do tekstu, BGE Base (768 wymiarów) do embeddingów i Aura-2 do głosu;
   brytyjski głos `pandora`, amerykański `luna`.
   `TEXT_PROVIDER`, `EMBEDDING_PROVIDER` i `TTS_PROVIDER` nadpisują `AI_MODE` dla zadania.
   Dostawca `compatible` używa `COMPATIBLE_BASE_URL`, `COMPATIBLE_API_KEY` i jawnie
   wybranych modeli/głosów. Przykład mieszany: `config/together.env.example`.
   Nazwa biblioteki `openai` nie oznacza korzystania z płatnego API OpenAI — SDK obsługuje
   też endpoint skonfigurowanego dostawcy. Każdy dostawca ma własny klucz i adres.
5. API: `AUTH_MODE=neon`, `STORAGE_MODE=s3`, `APP_ENV=production`, `AI_MODE=cloudflare`;
   `CORS_ORIGINS` i `PUBLIC_API_URL` zgodne z rzeczywistymi adresami.
   Web: `NEXT_PUBLIC_LOCAL_MODE=false`, `NEXT_PUBLIC_API_URL` wskazuje API.

### Migracje

Na nowej bazie z katalogu repozytorium (Python 3.13 z zależnościami backendu):

```bash
python scripts/migrate.py
```

`DATABASE_URL` ustaw bezpiecznie w środowisku. Migrator prowadzi tabelę wersji i jest
ponawialny. Compose stosuje SQL automatycznie przy pierwszym utworzeniu bazy.
Migracje zewnętrznej bazy uruchamiaj po potwierdzeniu celu wdrożenia.

### Vercel — wersja testowa

Repozytorium zawiera dwa projekty:

- Web: Root Directory `apps/web`, preset Next.js, build `npm run build`.
- API: Root Directory `apps/api`, preset FastAPI; entrypoint `main.py`;
  Python 3.13, zależności `requirements.txt`, maksymalny czas funkcji 300 s.

Dodaj zmienne środowiskowe, wykonaj migracje w testowej bazie i ustaw origin w Neon/R2/API.
Wyłącz lokalne konta. Presigned upload omija przesyłanie całego pliku przez funkcję Vercel.
Przed publikacją potrzebne są konkretne projekty, region i limit kosztów oraz potwierdzenie akcji.
Po publikacji należy sprawdzić rzeczywiste logowanie, upload, przetwarzanie, dyktando i usuwanie.
Sam `/health` dowodzi działania procesu, nie gotowości połączeń z usługami.

Nie wykonano jeszcze zewnętrznego wdrożenia ani testów rzeczywistych kont Neon/R2/AI.

### Cloudflare — późniejszy etap

R2 jest używane już w pierwszej wersji. Przeniesienie aplikacji jest osobną fazą:
sprawdzić zgodność Next.js z aktualnie zalecanym adapterem Workers (vinext/OpenNext)
oraz parserów FastAPI z Python Workers. Biblioteki natywne mogą wymagać Containers
lub odrębnego procesu ekstrakcji. Nie deklarujemy gotowego wdrożenia Cloudflare.

## Rozmowa z avatarem AI

Strona `/rozmowa`: użytkownik nagrywa wypowiedź (albo pisze), avatar 2D odpowiada głosem, a pod każdą
wypowiedzią pokazuje poprawioną wersję i krótkie wyjaśnienia (po polsku lub angielsku).

- Tryb „na zmianę”: nagranie → rozpoznanie mowy (Whisper w Workers AI) → poprawki i odpowiedź tutora
  (model tekstowy, wymuszony schemat JSON) → głos (TTS). Brak WebSocketów, więc działa na Vercel.
- Przeglądarka konwertuje nagranie do WAV 16 kHz mono (maks. 60 s, 3 MB). Brak zgody na mikrofon nie
  blokuje rozmowy: można pisać.
- Opcjonalny materiał jako kontekst (wyszukiwanie fragmentów w Qdrant). Rozmowy są prywatne dla konta.
- Konfiguracja: `STT_PROVIDER`, `CLOUDFLARE_STT_MODEL` (domyślnie `@cf/openai/whisper-large-v3-turbo`),
  limity `MAX_DAILY_TURNS` i `MAX_TURN_AUDIO_BYTES`. Bez płatnego fallbacku.
- Migracja `db/migrations/003_conversations.sql` musi zostać zastosowana przed wdrożeniem.

## Słówka i fiszki

Strona `/slowka`: AI wybiera z materiału słówka i zwroty (z tłumaczeniem, zdaniem przykładowym i jego
tłumaczeniem), a użytkownik ćwiczy je w czterech trybach: fiszki, quiz, uzupełnianie luk i tłumaczenie zdań.

- Powtórki w odstępach (pudełka Leitnera): po poprawnej odpowiedzi słówko wraca po 1, 3, 7, 14, 30 i 60 dniach;
  błąd cofa je do pudełka 0 (do powtórki od razu). „Opanowane” to pudełko 3 i wyższe. Pulpit pokazuje, ile słówek czeka.
- Kierunki: angielski → polski, polski → angielski albo mieszany. Wymowa (TTS) przy fiszkach i po odpowiedzi.
- Quiz i luki są sprawdzane algorytmicznie (jedna literówka w luce jest tolerowana); tłumaczenie zdań ocenia AI
  (każde wierne tłumaczenie jest akceptowane), a awaria AI nie zmienia postępów.
- Limity: `MAX_VOCAB_ITEMS` (1000 na konto) i `MAX_DAILY_VOCAB_ITEMS` (200 dziennie). Dane są prywatne dla konta.
- Migracja `db/migrations/005_vocabulary.sql` musi zostać zastosowana przed wdrożeniem.

## Czytanie na głos

Strona **Czytanie** (`/czytanie`) generuje z wybranego materiału krótki tekst (3–5 zdań, bez cyfr i symboli, na wybranym poziomie CEFR). Nagranie (do 80 s) jest zamieniane na WAV 16 kHz. Whisper ustala, które słowa padły, ale wybacza złą wymowę, dlatego serwer osobno sprawdza brzmienie (`apps/api/lingualab/pronunciation.py`): model fonemów HuBERT (ONNX, 122 MB, Apache-2.0) dopasowuje nagranie do wymowy ze słownika CMUdict, z wariantami brytyjskimi. Słowo rozpoznane, lecz źle wymówione, świeci na czerwono. Słowa spoza słownika są niebieskie („bez oceny wymowy”).

Ocena działa na naszym serwerze, bez dodatkowego konta i opłat. Model jest pobierany przy pierwszym użyciu instancji i sprawdzany sumą SHA-256. Próg czułości (`THRESHOLD`) dobrano na nagraniach 34 Polaków i 60 rodzimych użytkowników angielskiego (Speech Accent Archive): oznacza ok. 13% słów Polaków (27% słów z dźwięczną końcówką, 10% z „th”) i ok. 6% słów rodzimych użytkowników, w większości niesłusznie. Tych nagrań nikt nie ocenił słowo po słowie, więc odsetek przepuszczonych polskich błędów nie jest znany. Gdy modelu nie da się uruchomić, wynik pokazuje samą zgodność z tekstem i strona to zaznacza. Wyłącznik: `PRONUNCIATION_CHECK=false`; przy `STT` w trybie mock ocena się nie uruchamia.

**Porównanie z własnym głosem.** Po sprawdzeniu można odsłuchać całe swoje nagranie, a kliknięcie podświetlonego słowa odtwarza najpierw wycinek z nagrania, potem wzór. Czasy słów (`start`, `end`) pochodzą z oceny wymowy, więc bez niej działa tylko całe nagranie. Nagranie zostaje w pamięci otwartej karty: serwer go nie zapisuje i znika po odświeżeniu strony, a do tego czasu działa też po ponownym otwarciu tekstu (5 ostatnich nagrań).

**Podświetlanie na żywo.** W przeglądarkach z wbudowanym rozpoznawaniem mowy (Chrome, Edge) widać postęp już w trakcie czytania: dopasowanie do tekstu liczy `apps/web/lib/live-align.ts` na wynikach przeglądarki, a ostatnie, jeszcze niepewne słowo czeka na rozstrzygnięcie. Wynik serwera zastępuje podgląd po zakończeniu czytania. Przeglądarkowe rozpoznawanie wysyła dźwięk do dostawcy przeglądarki (np. Google), dlatego jest przełącznik „Podświetlaj słowa na żywo” z taką informacją (zapamiętywany lokalnie). W Safari i na iOS uruchomienie rozpoznawania wycisza nagrywany mikrofon, a Firefox go nie ma, więc tam `apps/web/lib/live-listen.ts` wysyła co ok. pół sekundy ostatnie sekundy nagrania do `POST /v1/readings/{id}/listen`. Model wymowy na serwerze (`pronunciation.follow`) dopasowuje dźwięk do dalszego ciągu znanego tekstu, bez użycia dostawcy AI; `GET` na ten sam adres wczytuje model z wyprzedzeniem. Ten sam model sprawdza całe czytanie, gdy rozpoznawanie mowy (Whisper) jest niedostępne albo wyczerpał się jego limit. Serwer zapisuje tylko dzienny licznik (`MAX_DAILY_LIVE_REQUESTS`, migracja `db/migrations/007_live_listening.sql` przed wdrożeniem). Po wyłączeniu wynik pojawia się dopiero po czytaniu.

API: `POST /v1/readings`, `GET /v1/readings[/{id}]`, `POST /v1/readings/{id}/attempts` (WAV), `GET /v1/readings/{id}/audio?word=N|sentence=N`, `DELETE`. Audio wzorcowe powstaje wyłącznie z tekstu własnego fragmentu użytkownika. Limity dzienne: `MAX_DAILY_READINGS`, `MAX_DAILY_READING_ATTEMPTS`.

## Wersja mobilna (PWA)

Aplikacja webowa jest instalowana jak zwykła aplikacja na telefonie (Android: Chrome/Edge, iPhone i iPad: Safari → Udostępnij → „Do ekranu początkowego”), bez sklepów i opłat:

- **Manifest** (`apps/web/app/manifest.ts`): nazwa, kolory, tryb pełnoekranowy (`standalone`), ikony 192/512 px i maskowalna, skróty do Rozmowy, Czytania i Słówek. Ikony są w `apps/web/public/icons/`.
- **Układ telefonu** (≤ 800 px): dolne menu z pulpitem, dyktandem, rozmową, czytaniem i słówkami, a Materiały, Historia i wylogowanie pod „Więcej”; obszary bezpieczne (`env(safe-area-inset-*)`), pola 16 px (iOS nie przybliża strony), przyciski min. 44 px.
- **Instalacja**: baner „Zainstaluj LinguaLab” (zdarzenie `beforeinstallprompt` w Chrome/Edge, krótka instrukcja w Safari na iPhonie), do zamknięcia; w zainstalowanej aplikacji się nie pokazuje.
- **Service worker** (`apps/web/public/sw.js`, tylko w buildzie produkcyjnym): zapamiętuje pliki statyczne i ikony oraz pokazuje stronę „Brak połączenia”, gdy nie ma sieci. Nie przechwytuje API ani logowania, więc żadne dane użytkownika nie trafiają do pamięci podręcznej. Praca offline nie jest obsługiwana — ćwiczenia wymagają AI.

## Zasady danych i ograniczenia

Limit domyślny: 10 MiB/plik, 100 dokumentów/konto, 200 nowych dyktand/dobę.
Maks. 200 stron PDF/slajdów, 200 000 znaków i 40 MiB rozpakowanego DOCX/PPTX.
Bez OCR; skany bez tekstu dają czytelny błąd. Wersja początkowa przetwarza synchronicznie;
większe obciążenie wymaga trwałej kolejki i workera. Operacje można ponowić po awarii.

Dokumenty są niezaufanym kontekstem, nie instrukcjami systemowymi.
Wzorzec nie trafia do publicznego API przed odpowiedzią. WER = (S+D+I)/N,
trafność = max(0, 1−WER) × 100. Interpunkcja i wielkość liter nie wpływają na wynik;
możliwa literówka jest heurystyczną etykietą substytucji. WER może przekroczyć 100%.

Usunięcie dokumentu usuwa plik, wektory, ćwiczenia i ich wyniki; UI informuje o tym przed usunięciem.
Awaria sprzątania pozostawia stan „Usuwanie” umożliwiający ponowienie.
Ocena pozostaje dostępna, jeżeli usługa wyjaśnień AI jest niedostępna.

Opcjonalny adapter syntezy OpenAI używa `/audio/speech`. Według dokumentacji OpenAI z 2026-12-18
model `gpt-4o-mini-tts` zostanie wyłączony 2027-01-06. Przed tym terminem trzeba
zaimplementować nowy przepływ Realtime Audio; sama zmiana nazwy modelu w konfiguracji
nie wystarczy. Cloudflare Aura-2 oraz lokalny eSpeak nie są objęte tym konkretnym terminem OpenAI.
Źródło: https://developers.openai.com/api/docs/guides/text-to-speech

## Dokumentacja workflowu

`context/projects/lingualab-ai/`: PRD (`product-brief.md`), architektura, schemat danych,
specyfikacja API, struktura komponentów, plan faz, strategia i dowody testów.
Oryginalny opis: `docs/original-product-requirements.md`.

## Koszty wersji testowej

Ustalony limit całkowity: **20 PLN/miesiąc**, preferowane **0 PLN**.
To ograniczenie decyzji o wdrożeniu, nie automatyczny limiter rachunków wielu dostawców.
Nie kupujemy kredytów ani nie włączamy płatnego planu bez zatwierdzenia konkretnego działania.

Rekomendowana infrastruktura testowa: Vercel/Neon/Qdrant w planach bezpłatnych,
R2 Standard w bezpłatnym limicie i Workers AI na Workers Free. Dostępność planów,
regionów i już wykorzystane limity trzeba sprawdzić na kontach przed publikacją.
R2 ma płatne przekroczenia i jego bezpłatny limit nie stanowi twardego limitu rachunku.
Limity plików i ćwiczeń aplikacji ograniczają obciążenie, ale nie gwarantują rachunku 0/20 PLN.

Cloudflare Workers Free udostępnia 10 000 Neurons dziennie; po przekroczeniu żądania
są odrzucane. Nie wolno zakładać tego zachowania dla istniejącego planu Workers Paid.
Together nie ma obecnie darmowego trialu i wymaga zakupu kredytów; nie jest domyślnym
wariantem bezpłatnym. Nie ma automatycznego przełączenia na Together ani OpenAI.

Zmiana modelu embeddingów wymaga nowej kolekcji Qdrant i przetworzenia materiałów
ponownie (`POST /v1/documents/{id}/process?reindex=true`). Nie mieszaj modeli
nawet przy tej samej liczbie wymiarów; starą kolekcję usuń jako osobną operację
utrzymaniową po sprawdzeniu migracji. Wyłączony/błędny dostawca nie powoduje
cichej podmiany embeddingów na mock.

Źródła sprawdzone 2026-12-18:
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/
- https://developers.cloudflare.com/workers-ai/models/bge-base-en-v1.5/
- https://developers.cloudflare.com/workers-ai/models/aura-2-en/
- https://developers.deepgram.com/docs/tts-models
- https://support.together.ai/articles/1862638756-changes-to-free-tier-and-billing-july-2025
