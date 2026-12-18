---
name: faustyna-bootstrap
description: Scaffold the approved app in a chosen workspace.
disable-model-invocation: true
---
# /faustyna-bootstrap — utwórz szkielet aplikacji

Tworzy aplikację zgodną z zatwierdzonym stackiem i zachowuje artefakty workflow. Nie uruchamia się w ciemno w katalogu z istniejącym kodem.

## Prerequisites

Wymaga `intake.md` ze statusem `planned`, `technical-foundation.md` i `implementation-plan.md`.

## Procedure

1. Przeczytaj decyzje techniczne i plan w całości.
2. Jeśli użytkownik nie podał `application-workspace`, zapytaj o docelowy katalog. Musi to być świadomie wskazany pusty katalog lub istniejące repo, którego stan został najpierw odczytany.
3. Zanim wykonasz polecenie tworzące pliki, pokaż: katalog docelowy, starter/komendę, pliki które mogą powstać oraz sposób zachowania istniejących plików. Uzyskaj potwierdzenie.
4. Uruchom zatwierdzony starter zgodnie z `technical-foundation.md`. Jeżeli komenda się nie powiedzie, zatrzymaj się bez przechodzenia do implementacji i zapisz błąd.
5. Zainstaluj tylko zależności wymagane przez zatwierdzony szkielet. Uruchom podstawowy build lub test startera.
6. Zapisz `context/projects/<project-id>/bootstrap.md`:

```markdown
---
project_id: <project-id>
status: bootstrapped
application_workspace: <absolute path>
updated: <YYYY-MM-DD>
---

## Scaffold command

## Created project structure

## Baseline verification

## Known setup issues
```

7. Zaktualizuj `intake.md` do `status: bootstrapped` tylko po udanym baseline verification.
8. Zatrzymaj się i podaj `/faustyna-implement <project-id>`.

## Verification

Sprawdź, że katalog aplikacji istnieje, `bootstrap.md` wskazuje literalną ścieżkę, baseline command zakończyło się sukcesem i `intake.md` ma `status: bootstrapped`.