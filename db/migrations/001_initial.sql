BEGIN;
CREATE TABLE documents (
 id varchar(36) PRIMARY KEY, owner_id varchar(255) NOT NULL,
 filename varchar(255) NOT NULL, object_key varchar(512) UNIQUE NOT NULL,
 size_bytes integer NOT NULL CHECK (size_bytes > 0),
 status varchar(20) NOT NULL CHECK (status IN ('uploaded','processing','ready','error','deleting')),
 error text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_owner ON documents(owner_id, created_at);
CREATE TABLE chunks (
 id varchar(36) PRIMARY KEY, document_id varchar(36) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
 position integer NOT NULL, content text NOT NULL, UNIQUE(document_id, position)
);
CREATE TABLE dictations (
 id varchar(36) PRIMARY KEY, owner_id varchar(255) NOT NULL,
 document_id varchar(36) NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
 level varchar(2) NOT NULL, accent varchar(2) NOT NULL, language varchar(2) NOT NULL,
 reference text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dictations_owner ON dictations(owner_id, created_at);
CREATE TABLE attempts (
 id varchar(36) PRIMARY KEY, dictation_id varchar(36) NOT NULL UNIQUE REFERENCES dictations(id) ON DELETE CASCADE,
 owner_id varchar(255) NOT NULL, answer text NOT NULL, result json NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attempts_owner ON attempts(owner_id, created_at);
COMMIT;
