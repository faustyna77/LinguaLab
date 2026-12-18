---
project_id: lingualab-ai
status: planned
updated: 2026-12-18
---
## Goal
Działająca, testowalna wersja dokumentów i dyktand z zatwierdzonymi integracjami.
## Scope and non-goals
Dokumenty, dyktanda, wyniki, pulpit i konta; realtime po pierwszym kompletnym przepływie.
Nie wykonujemy publikacji bez konkretnej konfiguracji i zatwierdzenia celu.
## Assumptions to resolve
Konta usług i budżet przed deployem. Lokalny test auth nie jest produkcyjnym logowaniem Neon.
## Implementation phases
1. Fundament: apps/web, apps/api, db, Docker, env i CI. Zależności: zatwierdzony stack/UI.
   Test: health API, typecheck i build web. Odbiór: uruchamialny szkielet, brak sekretów.
2. Konta i dokumenty: auth, repozytorium, parsery, R2 i Qdrant. Zależność: faza 1.
   Pliki: backend auth/models/documents/adapters, migracja, frontend materiałów i kont.
   Test: dwa konta, niedozwolone formaty/rozmiary, ekstrakcja i ponowienie; integracja usług.
   Odbiór: prywatny dokument ma status ready i jest możliwy do usunięcia.
3. Dyktanda: AI adaptery, scoring i sesja UI. Zależność: faza 2.
   Test: ukrycie wzorca, WER, integralność prób i awarie AI; pełny przepływ mock.
   Odbiór: odsłuch, odpowiedź, ocena i historia bez płatnych wywołań.
4. Pulpit i weryfikacja MVP: agregaty, stany i dokumentacja instalacji.
   Zależność: faza 3. Test: pytest, lint/typecheck/build, Playwright i integracje Docker.
   Odbiór: kryteria poniżej pokryte dowodami, znane ograniczenia zapisane.
4a. Dostawcy AI bez uzależnienia od OpenAI: Cloudflare Workers AI i OpenAI-compatible.
   Zależność: fazy 1–4. Pliki: config, adaptery AI, env i dokumentacja.
   Test: kontrakty HTTP, izolacja kluczy, błędy limitów bez płatnego fallbacku,
   wymiary embeddingów, audio i regresja pełnego przepływu lokalnego.
   Odbiór: brak wymogu klucza OpenAI przy innych dostawcach; konfiguracja per zadanie.
5. Wdrożenie testowe Vercel: zależność: faza 4 i połączenia z usługami.
   Test: zewnętrzny login, upload, dyktando i health w rzeczywistym środowisku.
   Odbiór: potwierdzony URL/revision i weryfikacja, dopiero po zgodzie na konkretny cel.
## Acceptance checks
Cudze dokumenty i wyniki niedostępne. Referencja niewidoczna przed submit.
PDF/DOCX/PPTX/TXT walidowane. WER deterministyczny. Audio odtwarzalne.
Historia/pulpit oparte na zapisanych wynikach. Tryb lokalny nie wymaga płatnego AI.
## Risks
Rozproszone usługi wymagają retry i izolacji. Limit czasu funkcji i duże archiwa.
Brak kont usług uniemożliwia rzeczywisty zewnętrzny test i publikację.
## Deferred work
Realtime voice, późniejszy deploy Cloudflare i skalowanie ekstrakcji przez trwałą kolejkę.
