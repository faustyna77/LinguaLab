---
name: faustyna-stack
description: Select and record the project technology stack.
disable-model-invocation: true
---
# /faustyna-stack — wybierz technologię i docelowy deploy

Ten etap wybiera technologię po zatwierdzeniu produktu i UI, ale przed planem. Zapisuje decyzje, których kolejne etapy nie mogą zgadywać.

## Prerequisites

Wymaga `intake.md` ze statusem `designed`, `product-brief.md` i `design-brief.md` dla tego samego projektu.

## Procedure

1. Przeczytaj oba briefy w całości. Wypisz wymagania wpływające na technologię: logowanie, dane, pliki, płatności, AI, realtime, integracje oraz wymagania UI.
2. Ustal z użytkownikiem lub zaproponuj do akceptacji:
   - frontend i runtime;
   - backend/API oraz zadania w tle, jeśli potrzebne;
   - baza danych, auth i przechowywanie plików;
   - dostawca hostingu, region, budżet i środowiska;
   - CI/CD, testy oraz monitorowanie;
   - granice MVP i świadomie odłożone zależności.
3. Zbadaj aktualną dokumentację tylko dla realnych kandydatów. Nie wybieraj technologii, której nie da się zweryfikować lub która przeczy wymogom produktu.
4. Przed zapisem uzyskaj wyraźne potwierdzenie finalnego wyboru.
5. Zapisz `context/projects/<project-id>/technical-foundation.md`:

```markdown
---
project_id: <project-id>
status: stack-selected
updated: <YYYY-MM-DD>
---

## Product constraints

## Selected stack

## Data, auth, and integrations

## Quality strategy

## Deployment target

## Operational constraints

## Alternatives rejected

## Open technical questions
```

6. Zaktualizuj `intake.md` do `status: stack-selected`.
7. Zatrzymaj się i podaj `/faustyna-plan <project-id>`.

## Guardrails

- Nie wybieraj stacku na podstawie samej popularności.
- Deploy target jest decyzją architektoniczną, ale faktyczne wdrożenie wykonuje wyłącznie `/faustyna-deploy`.
- Nie zapisuj sekretów, tokenów ani kluczy w artefaktach workflow.

## Verification

Sprawdź istnienie `technical-foundation.md`, komplet wszystkich sekcji, potwierdzony deployment target oraz `status: stack-selected` w `intake.md`.
