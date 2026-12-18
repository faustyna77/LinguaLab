"""Apply versioned SQL migrations to the explicitly configured PostgreSQL database."""
import os
from pathlib import Path
import psycopg

root = Path(__file__).resolve().parents[1]
url = os.environ["DATABASE_URL"].replace("postgresql+psycopg://", "postgresql://", 1)
with psycopg.connect(url) as connection:
    connection.execute("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())")
    connection.commit()
    connection.execute("SELECT pg_advisory_lock(67230418)")
    for path in sorted((root / "db/migrations").glob("*.sql")):
        if connection.execute("SELECT 1 FROM schema_migrations WHERE name=%s", (path.name,)).fetchone():
            continue
        sql = path.read_text().strip().removeprefix("BEGIN;").removesuffix("COMMIT;")
        connection.execute(sql)
        connection.execute("INSERT INTO schema_migrations(name) VALUES(%s) ON CONFLICT DO NOTHING", (path.name,))
        connection.commit()
        print("Applied", path.name)
