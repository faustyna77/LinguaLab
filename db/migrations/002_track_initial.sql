BEGIN;
CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
INSERT INTO schema_migrations(name) VALUES ('001_initial.sql') ON CONFLICT DO NOTHING;
INSERT INTO schema_migrations(name) VALUES ('002_track_initial.sql') ON CONFLICT DO NOTHING;
COMMIT;
