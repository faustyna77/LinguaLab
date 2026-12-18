---
name: faustyna-plan
description: Plan implementation from an approved product brief.
disable-model-invocation: true
---
# /faustyna-plan — przygotuj plan wdrożenia

Przekształca zatwierdzony brief w weryfikowalny plan implementacji. Ten etap nie edytuje aplikacji i nie dopisuje niezatwierdzonych funkcji.

## Prerequisites

Wymaga `intake.md` ze statusem `stack-selected`, `research.md`, `product-brief.md`, `design-brief.md` i `technical-foundation.md` dla wybranego projektu.

## Procedure

1. Przeczytaj wszystkie artefakty. `product-brief.md` jest źródłem prawdy dla zakresu, `design-brief.md` dla zatwierdzonego UI, `technical-foundation.md` dla decyzji technologicznych, a research tylko kontekstem.
2. Jeśli projekt ma istniejący kod, przeczytaj jego manifesty, strukturę, reguły i testy przed wskazaniem plików do zmiany. Jeśli kodu nie ma, oznacz decyzje techniczne jako otwarte, zamiast je zgadywać.
3. Podziel pracę na najmniejsze fazy dające weryfikowalny wynik. Dla każdej podaj cel, zależności, obszar zmiany, test i kryterium ukończenia.
4. Zapisz `context/projects/<project-id>/implementation-plan.md`:

```markdown
---
project_id: <project-id>
status: planned
updated: <YYYY-MM-DD>
---

## Goal

## Scope and non-goals

## Assumptions to resolve

## Implementation phases

## Acceptance checks

## Risks

## Deferred work
```

5. Zaktualizuj `intake.md` do `status: planned`.
6. Zatrzymaj się i podaj: `/faustyna-bootstrap <project-id>`. Nie twórz kodu w etapie planowania.

## Verification

Sprawdź istnienie planu, wszystkie jego sekcje, test lub kryterium odbioru dla każdej fazy oraz `status: planned` w `intake.md`.
