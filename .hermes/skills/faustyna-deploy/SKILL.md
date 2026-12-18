---
name: faustyna-deploy
description: Deploy a verified app to its approved target.
disable-model-invocation: true
---
# /faustyna-deploy — wdroż zweryfikowaną aplikację

Wdraża tylko aplikację, która ma aktualny udany artefakt weryfikacji i zatwierdzony target. Każde zewnętrzne utworzenie usługi, publikacja lub zmiana środowiska wymaga bezpośredniego potwierdzenia użytkownika.

## Prerequisites

Wymaga `intake.md` ze statusem `verified`, `technical-foundation.md`, `verification.md` ze statusem `verified` i `bootstrap.md`.

## Procedure

1. Przeczytaj artefakty w całości. Sprawdź, czy target deployu, wymagane domeny, zmienne środowiskowe i zakres wydatków są jednoznaczne.
2. Zbierz brakujące decyzje bez pytania o sekrety w czacie. Do poświadczeń użyj dostępnego bezpiecznego mechanizmu hosta lub poproś użytkownika o wykonanie autoryzacji lokalnie.
3. Przed zewnętrzną zmianą pokaż użytkownikowi: dostawcę, usługę, region, plan kosztowy, repo/branch, komendę lub API action oraz oczekiwany URL. Uzyskaj jednoznaczne potwierdzenie.
4. Wykonaj zatwierdzone wdrożenie. Po nim odczytaj docelowy status platformy i sprawdź publiczny health endpoint lub stronę.
5. Zapisz `context/projects/<project-id>/deployment.md`:

```markdown
---
project_id: <project-id>
status: deployed | failed
provider: <provider>
url: <deployed URL or null>
revision: <revision or null>
updated: <YYYY-MM-DD>
---

## Deployment target

## Approved action

## Deployment result

## Health evidence

## Follow-up work
```

6. Ustaw `intake.md` na `deployed` wyłącznie po potwierdzeniu bieżącego statusu i health checku.
7. Po udanym wdrożeniu zatrzymaj się. Wdrożenie kończy workflow.

## Verification

Nie deklaruj sukcesu na podstawie komendy push lub lokalnego testu. Odczytaj status właściwego wdrożenia oraz jego URL po zakończeniu.
