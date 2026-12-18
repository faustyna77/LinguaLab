---
project_id: lingualab-ai
status: shaped
updated: 2026-12-18
---
## Product premise
LinguaLab AI zamienia prywatne materiały edukacyjne na ćwiczenia angielskiego.
## Target user and problem
Wielu użytkowników z indywidualnymi kontami; nauka słownictwa i rozumienia ze słuchu
w kontekście własnych dokumentów zamiast wspólnego katalogu przykładowych treści.
## Adapted patterns
Biblioteka materiałów, sesja ćwiczenia i historia postępów. Bez aplikacji inspiracyjnej.
## Deliberate differences
Nie dotyczy porównania z inspiracją. Treści generowane na podstawie materiałów właściciela.
## MVP user flow
Rejestracja i logowanie → przesłanie PDF/DOCX/PPTX/TXT → walidacja i ekstrakcja →
wybór materiału, CEFR i akcentu → odsłuch zdania → transkrypcja → wynik i wyjaśnienie → historia.
## Functional requirements
FR1: Prywatne dokumenty z izolacją kont, limitami i możliwością usunięcia.
FR2: Fragmenty w PostgreSQL oraz filtrowany po użytkowniku i dokumencie indeks Qdrant.
FR3: Zdanie dobrane do kontekstu i CEFR; API nie ujawnia wzorca przed odpowiedzią.
FR4: Audio z powtórzeniem i zmianą szybkości, bez autoplay.
FR5: Wyrównanie słów, WER, trafność 0–100 i opis różnic; ocena niezależna od LLM.
FR6: Wyjaśnienie PL/EN; awaria wyjaśnienia nie usuwa wyniku.
FR7: Historia i pulpit z rzeczywistych danych konta.
FR8: Mock AI uruchamiany jawnie lokalnie, bez płatnych wywołań.
FR9: Klucze usług wyłącznie na backendzie; treść dokumentów jako niezaufane dane.
## Domain rule
Wzorzec jest ukryty aż do zapisania odpowiedzi. Każda próba dotyczy niezmiennego
zdania; nie można wielokrotnie nadpisywać odpowiedzi i poprawiać utrwalonego wyniku.
## Non-goals
Rozmowy głosowe są kolejnym etapem. OCR skanów, billing i panel administratora poza pierwszym MVP.
## Open questions
Konkretne projekty usług, region i budżet do ustalenia przed zewnętrznym wdrożeniem.
