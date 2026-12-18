---
project_id: lingualab-ai
status: designed
updated: 2026-12-18
---

# Propozycja UI do przeglądu

Potwierdzone: język polski, jasny motyw i zestaw ekranów.
Szczegóły zatwierdzone odpowiedzią: „Tak, akceptuję widoki i utworzenie szkieletu”.

## Układ i nawigacja

Na komputerze lewy panel: Pulpit, Materiały, Dyktando, Historia; na dole konto
i wylogowanie. Na telefonie nagłówek z menu i jedna kolumna treści.
Rozmowa AI pojawi się w nawigacji po wdrożeniu tej fazy.
Nagłówki, formularze i etykiety po polsku; treści ćwiczeń po angielsku.

## Ekrany i komponenty

1. Logowanie i rejestracja: email, hasło, potwierdzenie konta, odzyskanie hasła;
   komunikaty niewskazujące, czy cudzy adres ma konto. Powrót do żądanego widoku po logowaniu.
2. Pulpit: liczba materiałów, wykonane dyktanda, średnia trafność, ostatnie wyniki
   i najczęstsze błędy. Przy pierwszym wejściu przycisk „Dodaj pierwszy materiał”.
3. Materiały: lista z nazwą, formatem, datą i stanem przetwarzania;
   przycisk przesyłania i pole przeciągania pliku; akcje „Ćwicz” i „Usuń”.
   Usunięcie wymaga potwierdzenia z informacją o wpływie na dostępność materiału.
4. Dyktando: wybór gotowego materiału, CEFR A1–C2, odmiany brytyjskiej lub amerykańskiej
   i języka objaśnień; następnie odtwarzacz, powtórzenie i szybkość, pole odpowiedzi
   oraz „Sprawdź”. Tekst referencyjny pojawia się dopiero po wysłaniu.
   Wynik pokazuje trafność, WER, słowa pominięte/dodane/zastąpione i wyjaśnienie.
   Ocena algorytmiczna pozostaje widoczna przy awarii usługi wyjaśnień.
5. Historia: lista dat, materiałów, CEFR i wyników; widok szczegółów zawiera
   odpowiedź użytkownika, wzorzec, różnice i wyjaśnienie. Dostęp wyłącznie do swoich wyników.
6. Rozmowa AI (dalszy etap): wybór materiału i trybu rozmowy, zgoda na mikrofon,
   start/stop, stan połączenia, transkrypcja i korekty; brak zgody nie blokuje innych modułów.

## Stany i błędy

- Ładowanie: skeletony list; etykieta trwającej operacji; blokada powtórnego wysłania.
- Brak danych: wskazanie następnej czynności bez przykładowych wyników.
- Nieprawidłowy plik: konkretna przyczyna, wspierane formaty i rzeczywisty limit.
- Ekstrakcja: oczekuje/przetwarzanie/gotowy/błąd; brak tekstu (np. skan PDF bez OCR)
  z wyjaśnieniem i prośbą o plik z tekstem. OCR nie jest wymagany przez README.
- Awaria AI lub sieci: czytelny komunikat i kontrolowane ponowienie; zachowanie wpisanej odpowiedzi.
- Brak uprawnień lub wygaśnięcie sesji: logowanie z zachowaniem bezpiecznego powrotu.
- Sukces: potwierdzenie przesłania, zapisu wyniku lub usunięcia.

## Responsywność i dostępność

Od 360 px bez poziomego przewijania. Tabele na telefonach jako karty.
Pełna obsługa klawiaturą, widoczny fokus, etykiety formularzy, komunikaty aria-live,
kontrast WCAG AA i różnice słowne oznaczone także opisem, nie samym kolorem.
Bez automatycznego odtwarzania dźwięku. Ujawnienie zdania po oddaniu odpowiedzi
pozostaje zasadą ćwiczenia również dla technologii asystujących.

## Tokeny wizualne

Tło #F8FAFC, powierzchnie #FFFFFF, tekst #0F172A, tekst pomocniczy #475569,
główna akcja #1D4ED8, błąd #B91C1C, sukces #15803D; kontrast do weryfikacji.
Systemowa czcionka sans-serif, tekst podstawowy 16 px, skala odstępów 4/8/12/16/24/32 px,
rogi 12 px i subtelne obramowania. Komponenty shadcn/ui ze spójnymi stanami fokusu.

## Otwarte decyzje

Widoki zatwierdzone. Nie przekazano Figma; projekt nie zakłada integracji z Figma.
