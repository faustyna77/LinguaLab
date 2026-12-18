---
name: faustyna-start
description: Start a product workflow from link or interview.
disable-model-invocation: true
---
# /faustyna-start — rozpocznij projekt

Tworzy tożsamość jednego projektu i wybiera jedno z dwóch źródeł discovery: publiczną aplikację jako inspirację albo rozmowę od zera. To odpowiednik `/10x-new`, nie etap analizy ani planowania.

## Input

- `project-id` jest wymaganym unikalnym identyfikatorem kebab-case.
- Drugi argument jest opcjonalnym literalnym URL-em HTTP(S). Jego obecność oznacza tryb `inspiration-link`.
- Bez URL-a zapytaj użytkownika, czy chce `inspiration-link` czy `guided-interview`.

## Procedure

1. Zweryfikuj `project-id` względem `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`.
2. Jeśli podano URL, zweryfikuj wyłącznie schemat HTTP(S); nie poprawiaj adresu i nie otwieraj go jeszcze.
3. Jeśli URL-a nie ma, poproś użytkownika o wybór:
   - `inspiration-link` — użytkownik podaje publiczny link do analizy;
   - `guided-interview` — workflow zaczyna od wywiadu o problemie i MVP.
4. Odmów utworzenia, jeśli `context/projects/<project-id>/` już istnieje.
5. Utwórz `context/projects/<project-id>/intake.md` w formacie:

```markdown
---
project_id: <project-id>
source_mode: <inspiration-link|guided-interview>
source_url: <literal URL or null>
status: started
created: <YYYY-MM-DD>
updated: <YYYY-MM-DD>
---

## Initial intent

<!-- Literal user intent, if supplied. -->
```

6. Nie wykonuj researchu ani wywiadu w tym kroku.
7. Podaj następne polecenie: `/faustyna-research <project-id>`.

## Guardrails

- Link jest źródłem inspiracji, nie pozwoleniem na kopiowanie kodu, nazwy, tekstów, assetów lub identycznego layoutu.
- Nie wymyślaj celu produktu, persony ani funkcji za użytkownika.

## Verification

Sprawdź, że `intake.md` istnieje i zawiera `project_id`, `source_mode`, `source_url` oraz `status: started`.