BEGIN;
CREATE TABLE conversations (
 id varchar(36) PRIMARY KEY, owner_id varchar(255) NOT NULL,
 document_id varchar(36) REFERENCES documents(id) ON DELETE SET NULL,
 accent varchar(2) NOT NULL, language varchar(2) NOT NULL, level varchar(2) NOT NULL,
 greeting text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conversations_owner ON conversations(owner_id, created_at);
CREATE TABLE conversation_turns (
 id varchar(36) PRIMARY KEY,
 conversation_id varchar(36) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
 owner_id varchar(255) NOT NULL, position integer NOT NULL CHECK (position > 0),
 transcript text NOT NULL, corrected text NOT NULL, corrections json NOT NULL, reply text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(conversation_id, position)
);
CREATE INDEX conversation_turns_owner ON conversation_turns(owner_id, created_at);
COMMIT;
