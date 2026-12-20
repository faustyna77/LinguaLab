BEGIN;
ALTER TABLE conversations ADD COLUMN voice varchar(32);
COMMIT;
