-- Replace the generated D1 owner account with user-managed Worker secrets.
ALTER TABLE auth_sessions ADD COLUMN credential_tag TEXT NOT NULL DEFAULT '';
DELETE FROM auth_sessions;
DELETE FROM auth_attempts;
DROP TABLE auth_owner;
