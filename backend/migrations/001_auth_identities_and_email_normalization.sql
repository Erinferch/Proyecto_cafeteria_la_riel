-- 001_auth_identities_and_email_normalization.sql
-- Purpose: support multiple auth methods per single user (google/facebook/password/...)
-- Safe to run multiple times (idempotent where possible).
-- IMPORTANT: review and BACKUP the database before running on real data.

BEGIN;

-- 1) Normalize emails (trim + lowercase) and keep a canonical row per email.
--    (The Node merge script handles data moves; this SQL handles constraints/indexes.)

-- Ensure password_hash is nullable (Google-only accounts have no password).
ALTER TABLE usuarios ALTER COLUMN password_hash DROP NOT NULL;

-- Ensure email_verified exists.
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;

-- 2) auth_identities table (one row per linked method).
CREATE EXTENSION IF NOT EXISTS pgcrypto; -- for gen_random_uuid() on some setups

CREATE TABLE IF NOT EXISTS auth_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" integer NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  provider varchar(30) NOT NULL,
  provider_user_id varchar(255) NOT NULL,
  email varchar(255) NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

-- Unique provider identity (one Google account -> one identity row)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'UQ_auth_identities_provider_providerUserId'
  ) THEN
    ALTER TABLE auth_identities
      ADD CONSTRAINT "UQ_auth_identities_provider_providerUserId" UNIQUE (provider, provider_user_id);
  END IF;
END $$;

-- One identity per provider per user (a user can't link the same provider twice)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'UQ_auth_identities_user_provider'
  ) THEN
    ALTER TABLE auth_identities
      ADD CONSTRAINT "UQ_auth_identities_user_provider" UNIQUE ("userId", provider);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "IDX_auth_identities_userId" ON auth_identities("userId");

-- 3) Case-insensitive unique email on users.
--    First normalize values.
UPDATE usuarios SET correo = lower(trim(correo)) WHERE correo IS NOT NULL;

-- Drop old strict unique if you want to rely on the functional unique index (optional).
-- Keep the existing unique(correo) as-is is harmless once normalized, but the functional index
-- is the real guard against case/space variants.
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_usuarios_correo_lower" ON usuarios ((lower(trim(correo))));

COMMIT;

-- NOTES:
-- - Run the Node script `node scripts/merge-duplicate-users.js --dry-run` AFTER this to
--   see any duplicate-email users that must be merged before relying on uniqueness.
-- - Run `node scripts/merge-duplicate-users.js --apply` to actually merge them (after backup).
