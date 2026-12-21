BEGIN;
CREATE TABLE reading_passages (
 id varchar(36) PRIMARY KEY, owner_id varchar(255) NOT NULL,
 document_id varchar(36) REFERENCES documents(id) ON DELETE SET NULL,
 level varchar(2) NOT NULL, accent varchar(2) NOT NULL, text text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reading_passages_owner ON reading_passages(owner_id, created_at);
CREATE TABLE reading_attempts (
 id varchar(36) PRIMARY KEY,
 passage_id varchar(36) NOT NULL REFERENCES reading_passages(id) ON DELETE CASCADE,
 owner_id varchar(255) NOT NULL, transcript text NOT NULL,
 accuracy double precision NOT NULL, result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reading_attempts_passage ON reading_attempts(passage_id, created_at);
COMMIT;
