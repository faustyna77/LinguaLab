---
project_id: lingualab-ai
status: planned
updated: 2026-12-18
---
# Strategia testów
Jednostkowe: wyrównanie (substitution/insertion/deletion, puste odpowiedzi, powtórzenia,
interpunkcja i wielkość liter), chunking, formaty dokumentów, uszkodzone archiwa.
API: pełny przepływ z własnym plikiem fixture, dwa konta, ukrycie wzorca, ponowny submit,
brak gotowego dokumentu, usunięcie. Mocki tylko przez jawne testowe zależności.
JWT: poprawny EdDSA, błędny podpis, aud/iss, wygaśnięcie i brak sub.
Integracje: PostgreSQL z migracją, Qdrant z filtrami owner_id/document_id i magazyn S3
przez SDK. Zewnętrzny Neon/R2/Qdrant dopiero po podłączeniu testowych projektów.
Frontend: ESLint, TypeScript, produkcyjny build oraz Playwright dla pełnego przepływu
z mock AI i stanów empty/error. Testy nie używają rzeczywistych płatnych wywołań.
CI: te same bramki na pull request. Nie uznajemy lokalnego mocku za weryfikację wdrożenia.
