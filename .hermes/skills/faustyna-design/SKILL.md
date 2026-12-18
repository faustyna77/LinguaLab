---
name: faustyna-design
description: Define and approve the UI before implementation.
disable-model-invocation: true
---
# /faustyna-design — ustal dokładny wygląd aplikacji

Ten etap jest obowiązkowym kontraktem UI między product briefem a planem implementacji. Użytkownik zatwierdza układ, komponenty i stany ekran po ekranie. Agent nie przechodzi do implementacji na podstawie luźnego opisu „ładny, nowoczesny interfejs”.

## Prerequisites

Wymaga `context/projects/<project-id>/intake.md` ze statusem `shaped` oraz `product-brief.md`. Argument opcjonalny może być literalnym linkiem do pliku lub strony Figma.

## Design modes

Na początku zapytaj użytkownika o jeden tryb:

1. `Figma canvas` — użytkownik projektuje lub poprawia ekran w Figma; agent wykorzystuje link i dostępne narzędzia Figma/MCP do odczytu kontekstu lub do zapisu na canvas tylko wtedy, gdy takie narzędzie jest faktycznie dostępne i użytkownik potwierdzi zmianę.
2. `Guided visual specification` — użytkownik ustala wygląd w rozmowie ekran po ekranie; wynik jest szczegółowym `design-brief.md`, który można następnie odwzorować w Figma lub kodzie.
3. `Reference analysis` — użytkownik przekazuje linki lub screenshoty jako inspiracje; agent opisuje wzorce, a użytkownik zatwierdza własną, odrębną wersję.

Nie zakładaj dostępności Figma MCP. Przed użyciem sprawdź listę rzeczywiście dostępnych narzędzi. Nie konfiguruj MCP ani nie loguj użytkownika bez jego osobnej prośby.

## Procedure

1. Przeczytaj `product-brief.md` oraz, jeśli istnieje, `research.md`. Przypomnij tylko zatwierdzony flow MVP.
2. Wybierz z użytkownikiem tryb designu i kolejność ekranów z flow MVP.
3. Dla każdego ekranu ustal i poproś o potwierdzenie:
   - cel ekranu i najważniejszą akcję;
   - hierarchię oraz layout: nagłówek, nawigację, główną treść, panele i CTA;
   - komponenty oraz ich warianty;
   - treść interfejsu, microcopy i puste stany;
   - stany loading, error, success i permission-denied;
   - zachowanie mobile/desktop;
   - tokeny wizualne: typografia, spacing, kolory, obramowania i elevacja;
   - dostępność: kontrast, focus, klawiatura oraz zrozumiałe nazwy akcji.
4. Dla trybu `Figma canvas`:
   - zapisz kanoniczny Figma URL;
   - odczytaj design context wyłącznie, gdy MCP faktycznie udostępnia odpowiednie narzędzie;
   - przed zapisem do Figma pokaż użytkownikowi, co ma zostać stworzone lub zmienione, i uzyskaj potwierdzenie;
   - jeśli narzędzie do zapisu nie istnieje, poprowadź użytkownika przez ręczne utworzenie ekranu i nadal zapisz decyzje w briefie.
5. Zapisz `context/projects/<project-id>/design-brief.md`:

```markdown
---
project_id: <project-id>
status: designed
mode: <figma-canvas|guided-visual-specification|reference-analysis>
figma_url: <literal URL or null>
updated: <YYYY-MM-DD>
---

## Design direction

## Screen inventory

## Per-screen specifications

## Navigation and interaction model

## Component inventory and variants

## Visual tokens

## Content and UI states

## Responsive and accessibility requirements

## Approved decisions

## Open design questions
```

6. Zaktualizuj `intake.md` do `status: designed` dopiero po zatwierdzeniu wszystkich ekranów MVP.
7. Zatrzymaj się i podaj: `/faustyna-stack <project-id>`. Nie wybieraj technologii ani hostingu przed zatwierdzeniem widoków.

## Guardrails

- Figma jest źródłem projektu UI, gdy użytkownik wskaże plik; `design-brief.md` pozostaje przenośnym zapisem decyzji.
- Nie kopiuj cudzego brandingu, tekstów, assetów ani layoutu 1:1 z referencji.
- Nie deklaruj widoku jako zatwierdzonego bez wyraźnej decyzji użytkownika.
- Nie uruchamiaj implementacji, dopóki nie istnieje `design-brief.md` ze statusem `designed`.

## Verification

Sprawdź istnienie `design-brief.md`, komplet wszystkich sekcji, specyfikację każdego ekranu MVP i status `designed` w `intake.md`. Dla trybu Figma sprawdź, że zapisany URL jest literalnym URL-em podanym przez użytkownika.
