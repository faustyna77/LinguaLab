---
project_id: lingualab-ai
status: execution-authorized
created: 2026-12-18
updated: 2026-12-18
---

# Wywiad — LinguaLab AI

## Źródła i cel

Źródło wymagań: README.md w katalogu głównym repozytorium.
Polecenie użytkownika: „czy mozesz uzyc tego workflowu co tam jest do implementacji tej aplaikcji?”
Workflow: .hermes/skills/faustyna-workflow/SKILL.md, tryb interview.
Brak przekazanego adresu aplikacji inspiracyjnej.

Cel zapisany w README: aplikacja do nauki angielskiego z własnych materiałów edukacyjnych.
Grupa docelowa: wielu użytkowników z osobnymi kontami.
Dotychczasowe alternatywy i ich koszt: brak informacji; nie deklarujemy ich jako potwierdzonych.

## Potwierdzony zakres z README

- Dokumenty PDF, DOCX, PPTX i TXT: przesyłanie, ekstrakcja, podział na fragmenty, metadane, wyszukiwanie kontekstu i usuwanie.
- Dyktanda według CEFR: zdania z materiałów, synteza mowy, powtórzenie i szybkość odtwarzania; odpowiedź wzorcowa ukryta do oddania transkrypcji.
- Ocena: wyrównanie słów, odległość edycyjna, substytucje, wstawienia, usunięcia, pisownia, WER i znormalizowana trafność; wyjaśnienia po polsku lub angielsku i zapis wyników.
- Pulpit: dokumenty, ćwiczenia, średnia trafność, częste błędy i historia nauki.
- Dalszy etap: rozmowy głosowe z kontekstem materiałów, korekty, sugestie słownictwa, przeformułowania, pytania, angielski brytyjski i amerykański.
- Bezpieczeństwo: uwierzytelnianie, izolacja użytkowników, walidacja i limity plików, klucze wyłącznie na backendzie, dokumenty jako niezaufane dane.
- Brak demonstracyjnych danych w produkcji; mock AI do lokalnych testów bez płatnych wywołań.

## Technologia i jakość z README

Next.js, React, TypeScript, Tailwind CSS, shadcn/ui; Python FastAPI;
PostgreSQL i Supabase; OpenAI, STT, TTS i komunikacja głosowa realtime; Docker.
Architektura modułowa, konfiguracja środowiska, obsługa błędów, dokumentacja API i testy automatyczne.
Przed implementacją: PRD, architektura, schemat bazy, specyfikacja API, struktura komponentów, roadmapa i strategia testowania.
Kolejność implementacji: dokumenty i dyktando przed rozmowami realtime.

## Upoważnienie i ograniczenia

Użytkownik zlecił implementację aplikacji za pomocą istniejącego workflowu.
Katalog aplikacji: /home/t3factory/LinguaLab.
Zakres obejmuje implementację i wdrożenie na Vercel wskazany przez użytkownika.
Środowisko testowe na Vercel potwierdzone w kolejnej odpowiedzi.
Projekt/konto Vercel, domena i budżet usług: nieustalone.
Nie zapisujemy sekretów w artefaktach.

## Pytania wysłane do użytkownika

1. Użytek osobisty czy wielu użytkowników z osobnymi kontami?
2. Czy zaakceptować polski interfejs, jasny motyw i ekrany: pulpit, materiały, dyktando, historia, a następnie rozmowa AI?
3. Czy zakres ma obejmować lokalną aplikację z testami i mock AI, czy także wskazane wdrożenie?

Dosłowne odpowiedzi użytkownika:

1. „Dla wielu użytkowników z osobnymi kontami”.
2. „Tak, przyjmij ten kierunek”.
3. „Aplikacja z wdrożeniem na wskazany przeze mnie hosting”.
4. Odpowiedź na pytanie o hosting: „vercel”.
5. Zmiana propozycji technicznej: „chce w clouflare i neon console albo jakas baza wektorowa do qudrant”.
6. Cel bieżącego wdrożenia: „wersja testowa na razie na vercelu”.

Zmodyfikowano propozycję: Neon PostgreSQL z pgvector, logowanie managed Better Auth
w Neon i prywatne pliki w Cloudflare R2. Qdrant jest opcją dodatkowego indeksu
wektorowego zamiast pgvector. To propozycja, jeszcze bez potwierdzenia finalnego wyboru.
Cloudflare jako późniejszy hosting jest interpretacją wymagającą potwierdzenia.

Zatwierdzono polski interfejs, jasny motyw i ekrany: pulpit, materiały, dyktando, historia oraz rozmowa AI w późniejszym etapie.

## Otwarte decyzje do dalszego doprecyzowania

Szczegóły widoków i ich stanów, responsywność i dostępność; granice pierwszego wydania;
lokalne uruchamianie usług i auth; bramki jakości i CI; ewentualny hosting, region,
budżet, prywatność i termin. Kolejne pytania powinny wynikać z odpowiedzi na powyższe.

## Decyzja o kompletności

Decyzje potrzebne do lokalnej implementacji potwierdzone w sekcji poniżej.
Bootstrap i pierwsze MVP wykonane; dokumenty progress.md i verification.md opisują dowody.
Brakujące konta i budżet pozostają granicą wdrożenia zewnętrznego.

## Końcowe potwierdzenia

„Wybieram Neon + Qdrant + logowanie Neon + R2”.
„Tak, docelowo aplikacja na Cloudflare”.
„Tak, akceptuję widoki i utworzenie szkieletu”.

UI, stos i lokalne wykonanie zatwierdzone. Szczegóły kont i budżetu pozostają blokerem wyłącznie zewnętrznego wdrożenia.

## Konta i budżet
Użytkownik: „Mam oba konta” (Cloudflare i Qdrant Cloud).
Budżet: „20 zl ale najlepeij jakby bylo za darmo bo zamaisyt openai moglabym wykorzytsac innych dostawcow typu togetherai itp”.
Budżet maksymalny 20 PLN/miesiąc, preferowane 0 PLN; alternatywni dostawcy AI dozwoleni.
