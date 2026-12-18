---
name: faustyna-verify
description: Verify completed work against plan acceptance criteria.
disable-model-invocation: true
---
# /faustyna-verify — zbierz dowody jakości

Weryfikuje ukończoną aplikację względem planu, UI oraz kryteriów akceptacji. Wynik jest dowodem przed wdrożeniem, a nie deklaracją agenta.

## Prerequisites

Wymaga `intake.md` ze statusem `implemented`, `implementation-plan.md`, `design-brief.md`, `progress.md` oraz `bootstrap.md`.

## Procedure

1. Przeczytaj kryteria akceptacji, decyzje UI i dowody z implementacji.
2. W aplikacji uruchom odpowiednie testy, lint, build oraz testy przeglądarkowe, jeśli wynik ma widok UI.
3. Sprawdź szczególnie pozytywne flow MVP oraz loading, error i empty state opisane w design briefie.
4. Zapisz `context/projects/<project-id>/verification.md`:

```markdown
---
project_id: <project-id>
status: verified | failed
updated: <YYYY-MM-DD>
---

## Commands and results

## Acceptance-criteria evidence

## UI evidence

## Defects or blockers

## Deployment readiness
```

5. Ustaw `intake.md` na `verified` tylko gdy wszystkie wymagane bramki przeszły. Przy błędzie ustaw lub pozostaw status `implementing` i wskaż konkretną fazę do poprawy.
6. Tylko w przypadku sukcesu podaj `/faustyna-deploy <project-id>`.

## Verification

Sprawdź, że każdemu kryterium akceptacji odpowiada rzeczywisty wynik testu albo manualny dowód i że nie ma ukrytych niepowodzeń.
