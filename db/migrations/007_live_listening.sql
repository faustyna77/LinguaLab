BEGIN;
CREATE TABLE live_listening (
 owner_id varchar(255) NOT NULL, day date NOT NULL, requests integer NOT NULL,
 PRIMARY KEY (owner_id, day)
);
COMMIT;
