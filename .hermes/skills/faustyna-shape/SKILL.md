---
name: faustyna-shape
description: Shape research into an original MVP product brief.
disable-model-invocation: true
---
# /faustyna-shape — zatwierdź własny produkt

Prowadzi decyzje podobne do `/10x-shape`, wykorzystując research tylko jako źródło kontekstu. Nie zamienia inspiracji w kopię produktu.

## Prerequisites

Wymaga `intake.md` ze statusem `researched` oraz `research.md` dla tego samego `project-id`.

## Procedure

1. Odczytaj oba artefakty i krótko oddziel fakty, hipotezy oraz decyzje, które użytkownik musi podjąć.
2. Zadaj tylko pytania, które definiują produkt:
   - kto korzysta i jaki problem jest najważniejszy;
   - jakie maksymalnie trzy wzorce funkcjonalne lub UX zostają zaadaptowane;
   - czym własny produkt ma różnić się od inspiracji;
   - jaki jest pierwszy kompletny flow MVP;
   - jaką decyzję domenową wykonuje aplikacja;
   - co jest poza zakresem v1.
3. Po potwierdzeniu przez użytkownika zapisz `context/projects/<project-id>/product-brief.md`:

```markdown
---
project_id: <project-id>
status: shaped
updated: <YYYY-MM-DD>
---

## Product premise

## Target user and problem

## Adapted patterns

## Deliberate differences

## MVP user flow

## Functional requirements

## Domain rule

## Non-goals

## Open questions
```

4. Zapisuj tylko decyzje użytkownika; brakujące informacje zostaw w `Open questions`.
5. Zaktualizuj `intake.md` do `status: shaped`.
6. Zatrzymaj się i podaj: `/faustyna-design <project-id>`. Nie planuj implementacji przed zatwierdzeniem widoków i komponentów UI.

## Verification

Sprawdź wszystkie sekcje `product-brief.md`, co najmniej jeden non-goal oraz kompletny flow MVP. Potwierdź `status: shaped` w `intake.md`.
