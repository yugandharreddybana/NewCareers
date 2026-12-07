-- Remove Google OAuth columns and restore password-required accounts.
SET search_path TO careerops;

-- Former Google-only users get a placeholder hash and must use forgot-password.
-- bcrypt of marker "oauth-removed-no-login-v137" (not a published login password).
UPDATE users
SET password_hash = '$2a$10$NedipTz8TxO89VR.Ou/PcO.XVjZAUboqFjUWypk5NO6mVbrU7KKd2'
WHERE password_hash IS NULL OR btrim(password_hash) = '';

ALTER TABLE users
    ALTER COLUMN password_hash SET NOT NULL;

DROP INDEX IF EXISTS idx_users_google_sub;

ALTER TABLE users DROP COLUMN IF EXISTS google_sub;
ALTER TABLE users DROP COLUMN IF EXISTS auth_provider;
