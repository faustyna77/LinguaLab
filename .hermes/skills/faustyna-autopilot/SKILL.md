---
name: faustyna-autopilot
description: Build workflow artifacts from a prepared brief without repeating answered interview questions.
disable-model-invocation: true
---
# /faustyna-autopilot — zbuduj workflow z gotowego briefu

Uruchamia workflow na podstawie gotowych odpowiedzi zapisanych przez użytkownika, zamiast prowadzić ten sam wywiad w czacie. Nie jest osobnym etapem: wykonuje istniejące etapy w ich kolejności i zapisuje ich normalne artefakty.

## Input

- `project-id` jest wymaganym unikalnym identyfikatorem kebab-case.
- `input-file` jest opcjonalną ścieżką do pliku z odpowiedziami. Domyślnie użyj `context/projects/<project-id>/workflow-input.md`.
- Wzór pliku jest w `context/templates/workflow-input.md`.
- Plik musi jednoznacznie opisywać produkt, użytkownika, problem, MVP, non-goals, design, stack, testy, hosting i zakres autopilota. Nie zgaduj brakujących informacji.

## Procedure

1. Sprawdź `project-id`, obecność pliku wejściowego i jego kompletność. Jeśli istnieje `intake.md`, nie nadpisuj artefaktów bez sprawdzenia zgodności z zapisanym stanem.
2. Przeczytaj `.agents/skills/faustyna-workflow/SKILL.md`, ten plik oraz cały input. Traktuj literalne odpowiedzi w input jako odpowiedzi użytkownika, a nie jako hipotezy agenta.
3. Wykonuj kolejno `start`, `research`, `shape`, `design`, `stack` i `plan`. Dla każdego etapu utwórz zwykły artefakt, odczytaj go po zapisie i sprawdź wymagane sekcje oraz status.
4. Nie pytaj ponownie o informację jednoznacznie zapisaną w input. Zatrzymaj się tylko, gdy brakuje koniecznej decyzji, input jest sprzeczny, wymaga niedostępnego narzędzia lub występuje ryzyko, którego input nie obejmuje. Zapisz konkretny blocker w bieżącym artefakcie i powiedz, jaką najmniejszą odpowiedź trzeba dopisać do input.
5. Zapisz `context/projects/<project-id>/autopilot-log.md` z użytym inputem, ukończonymi etapami, artefaktami, wynikami weryfikacji i blockerami. Nie kopiuj sekretów do logu.
6. Respektuj `## Autopilot scope` z input:
   - `planning` — zatrzymaj się po `plan`.
   - `through-verify` — przed `bootstrap` i `implement` sprawdź dosłowne upoważnienie w sekcji `## Execution authorization`, następnie wykonaj istniejące etapy i ich testy. Brak upoważnienia zatrzymuje autopilota przed zmianą aplikacji.
   - `through-deploy` — after successful `verify`, deploy automatically only when this is a test or staging deployment, `auto_deploy: yes`, and the configured provider, project, branch, region, cost limit, and expected URL match the real target exactly. `on_deployment_mismatch: stop` is required; any mismatch, missing field, new paid service, or `production` target requires current confirmation in this conversation.
7. Kończ po pierwszym blokerze albo po pełnym zakresie. Nie omijaj etapów, nie uruchamiaj deployu bez aktualnego potwierdzenia i nie deklaruj sukcesu bez odczytania zapisanych artefaktów lub stanu zewnętrznego.

## Verification

Sprawdź, że wszystkie ukończone artefakty mają zgodny `project_id`, wymagane sekcje i prawidłowy status; że `autopilot-log.md` wskazuje użyty plik wejściowy oraz wynik każdego wykonanego etapu; oraz że nie wykonano czynności poza zakresem lub bez wymaganej zgody.