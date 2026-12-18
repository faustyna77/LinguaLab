---
project_id: lingualab-ai
status: implemented
updated: 2026-12-18
---
# Schemat danych
Źródło wykonywalne: db/migrations/001_initial.sql, historia migracji przez 002_track_initial.sql.
Neon Auth zarządza własnym schematem; nie modyfikujemy tabel kont SDK.
owner_id jest podmiotem ze zweryfikowanego JWT, a nie wartością z formularza.

| Tabela | Rola | Relacje i ograniczenia |
|---|---|---|
| documents | metadane prywatnego pliku i stan przetwarzania | owner_id, unikalny object_key, dodatni size_bytes |
| chunks | tekst fragmentów | document_id CASCADE, unikalna pozycja w dokumencie |
| dictations | niezmienne zdanie i ustawienia | document_id CASCADE, owner_id, CEFR/accent/language |
| attempts | odpowiedź i ocena JSON | dictation_id UNIQUE CASCADE; owner_id, WER i operacje w result |
| schema_migrations | wersje SQL | name PRIMARY KEY |

Qdrant: punkt o ID fragmentu, embedding, payload owner_id i document_id;
indeksy keyword obu pól. Zapytania zawsze filtrują po obu polach, a uzyskane ID
ponownie weryfikowane są w relacyjnej bazie dokumentu.
R2: losowe klucze z prefiksem skrótu owner_id. Bucket prywatny, bez publicznych URL.
Usunięcie dokumentu usuwa także ćwiczenia i wyniki; UI wymaga potwierdzenia tego skutku.
Stan deleting pozwala ponowić porządki po awarii R2/Qdrant.
