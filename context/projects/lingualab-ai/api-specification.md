---
project_id: lingualab-ai
status: planned
updated: 2026-12-18
---
# API v1
Wszystkie endpointy poza /health wymagają Authorization: Bearer <Neon JWT>.
Dokumentacja wykonawcza: /docs i /openapi.json FastAPI. Błędy JSON z detail;
401 brak tożsamości, 404 nieznany/cudzy zasób, 409 konflikt stanu,
413 limit, 422 walidacja, 503 zależność niedostępna.

| Metoda | Endpoint | Dane i wynik |
|---|---|---|
| GET | /health | stan procesu, bez sekretów |
| GET | /v1/documents | dokumenty właściciela |
| POST | /v1/documents | filename, size_bytes → id, upload_url, upload_headers |
| POST | /v1/documents/{id}/process | walidacja obiektu, ekstrakcja, indeksacja; status dokumentu |
| DELETE | /v1/documents/{id} | usunięcie dokumentu i kontekstu, 204 |
| POST | /v1/dictations | document_id, level, accent, language → id i ustawienia; bez wzorca |
| GET | /v1/dictations/{id}/audio | plik audio; przed próbą też dostępny właścicielowi |
| POST | /v1/dictations/{id}/submit | answer → wzorzec, wynik, operacje i wyjaśnienie |
| GET | /v1/history | utrwalone próby użytkownika |
| GET | /v1/dashboard | dokumenty, ćwiczenia, średnia trafność i częste błędy |

Rejestracja/logowanie/reset hasła realizowane przez proxy SDK Neon Auth w Next.js;
backend nie przechowuje haseł. Powtórne submit tej samej odpowiedzi zwraca zapisany wynik,
innej odpowiedzi: 409. Brak danych wzorcowych w API przed submit.
