---
project_id: lingualab-ai
status: blocked-at-deploy
updated: 2026-12-18
---
## Input
context/projects/lingualab-ai/workflow-input.md
## Completed stages
start, research, shape, design, stack, plan: pliki utworzone i odczytane,
zgodny project_id, decyzje użytkownika zapisane. Schema SQL w db/migrations/001_initial.sql.
## Current stage
bootstrap, implement fazy 1–4 i 4a i verify lokalnego MVP ukończone.
61 testów backendu, 4 E2E, lint/typecheck/build i migracje PASS.
Oczekiwanie na konfigurację zewnętrznego wdrożenia; patrz deployment-preflight.md.
## Permission boundary
Wdrożenie zewnętrzne dopiero po weryfikacji, wskazaniu projektów i regionu, z limitem 20 PLN/miesiąc (preferowane 0)
oraz potwierdzeniu konkretnej akcji. Lokalny bootstrap i implementacja upoważnione.
## Blockers
Brak połączeń z usługami i limitu kosztów blokuje realny deploy, nie lokalne testy.

## Połączenia kont
Konta Vercel, Neon, Cloudflare i Qdrant Cloud potwierdzone. Nie mamy jeszcze
upoważnionego dostępu API do ich odczytu. Przygotowano skrypt inspect-cloud-accounts.py,
który czyta tokeny wyłącznie z plików prywatnych i drukuje wybrane metadane.
Skrypt nie tworzy usług, nie wykonuje inference ani nie zmienia subskrypcji.
