---
name: faustyna-implement
description: Implement one approved workflow phase with tests.
disable-model-invocation: true
---
# /faustyna-implement — wdroż jedną fazę planu

Wykonuje dokładnie jedną nieukończoną fazę zatwierdzonego planu w aplikacji wskazanej przez bootstrap. Nie łączy wielu zmian ani nie omija testów.

## Prerequisites

Wymaga `intake.md` ze statusem `bootstrapped` albo `implementing`, `implementation-plan.md` i `bootstrap.md` z istniejącą ścieżką aplikacji.


## Procedure

1. Przeczytaj plan, bootstrap oraz aktualny `progress.md`, jeśli istnieje. Wybierz pierwszą nieukończoną fazę albo fazę wskazaną w argumencie.
2. Przeczytaj przed zmianą wszystkie pliki, testy i reguły projektu dotyczące tej fazy.
3. Zaimplementuj wyłącznie zatwierdzony zakres fazy. Dodaj lub zaktualizuj ukierunkowane testy.
4. Uruchom właściwe testy, lint i build. Jeśli któraś bramka nie przechodzi, napraw przyczynę albo zapisz konkretny blocker; nie oznaczaj fazy jako ukończonej.
5. Zapisz lub zaktualizuj `context/projects/<project-id>/progress.md`:

```markdown
---
project_id: <project-id>
status: implementing
updated: <YYYY-MM-DD>
---

## Completed phases

## Current phase

## Test evidence

## Blockers

## Remaining phases
```

6. Gdy plan nadal ma fazy, zatrzymaj się i podaj kolejne `/faustyna-implement <project-id> [phase]`. Gdy nie ma, zaktualizuj `intake.md` do `status: implemented` i podaj `/faustyna-verify <project-id>`.

## Verification

Przed odpowiedzią sprawdź status testów, spójność progressu z planem i brak fałszywego oznaczenia ukończenia.
