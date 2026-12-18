---
project_id: lingualab-ai
status: bootstrapped
application_workspace: /home/t3factory/LinguaLab
updated: 2026-12-18
---
## Scaffold command
Ręczne utworzenie apps/web (Next.js), apps/api (FastAPI) i db/migrations;
instalacja npm i pip w kontenerach Node 22 i Python 3.13.
## Created project structure
apps/web, apps/api, db/migrations, .env.example, Dockerfile dla obu aplikacji.
Istniejące pliki README, .hermes, skills-lock i dokumenty zachowane.
## Baseline verification
PASS: Next.js 16.5.3 npm run build; API python -m pytest tests/test_bootstrap.py: 1 passed.
## Known setup issues
Brak Node i pip na hoście. Pierwsze npm install z UID 1000 nie miało dostępu
zapisu; wykryto właściwy UID 1001 i ponowiono bootstrap z poprawionym UID.
Docker działa w trybie rootless: prawidłowe mapowanie hosta zapewnia domyślny użytkownik kontenera. Powtórzenie z domyślnym użytkownikiem zakończyło się sukcesem.

## Przegląd po rozszerzeniu AI
Zachowano workspace i zależności; nowe adaptery używają już zainstalowanych httpx i SDK.
Nie uruchamiano nowego scaffoldingu ani nie nadpisywano istniejących danych.
Frontend bez zmian. Backend przebudowany w Compose, regresja backend/API/E2E PASS.
