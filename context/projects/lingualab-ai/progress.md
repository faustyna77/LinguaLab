---
project_id: lingualab-ai
status: locally-verified
updated: 2026-12-18
---
## Completed phases
1. Fundament: Next.js/FastAPI, Docker, env, migracje i CI.
2. Konta i dokumenty: weryfikator Neon JWT, lokalny wybór tożsamości testowej,
   parsery, adaptery R2/Qdrant i autoryzacja właściciela.
3. Dyktanda: generowanie, embeddingi, audio i mock AI, scoring, niezmienne próby.
4. Pulpit/historia, stany UI, dokumentacja i lokalna weryfikacja MVP.
4a. Dostawcy Cloudflare Workers AI i OpenAI-compatible; wybór per zadanie, bez fallbacku.
## Current phase
5. Przygotowanie publikacji Vercel test — blokada konfiguracji zewnętrznej.
## Test evidence
61 testów backendu na rzeczywistym lokalnym PostgreSQL/Qdrant; 4 E2E desktop/mobile;
lint, TypeScript, build, ponawialne migracje i kontrola artefaktów PASS.
Szczegóły i granice: verification.md.
## Blockers
Brak podłączonych kont/projektów/sekretów Vercel, Neon, R2, Qdrant i wybranego dostawcy AI.
Limit kosztów 20 PLN, preferowane 0; region nieustalony. Nie utworzono ani nie zmieniono zewnętrznych usług.
## Remaining phases
5. Podłączyć testowe usługi, zatwierdzić konkretny cel, opublikować i wykonać smoke test.
Dalsza iteracja: rozmowy realtime, migracja adaptera TTS i docelowy Cloudflare.
