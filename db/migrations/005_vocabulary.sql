BEGIN;
CREATE TABLE vocab_items (
 id varchar(36) PRIMARY KEY, owner_id varchar(255) NOT NULL,
 document_id varchar(36) REFERENCES documents(id) ON DELETE SET NULL,
 term varchar(80) NOT NULL, term_key varchar(80) NOT NULL,
 translation varchar(160) NOT NULL, example text NOT NULL, example_pl text NOT NULL,
 box integer NOT NULL DEFAULT 0 CHECK (box BETWEEN 0 AND 5),
 due_at timestamptz NOT NULL DEFAULT now(),
 correct_count integer NOT NULL DEFAULT 0, wrong_count integer NOT NULL DEFAULT 0,
 last_reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner_id, term_key)
);
CREATE INDEX vocab_items_due ON vocab_items(owner_id, due_at);
COMMIT;
