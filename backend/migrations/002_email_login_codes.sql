-- 002_email_login_codes.sql
-- Stores one-time 6-digit login/verification codes (hashed). Safe to run once.
-- NOTE: TypeORM synchronize:true will also create this in dev; this is for explicit/prod setups.

BEGIN;

CREATE TABLE IF NOT EXISTS email_login_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id integer NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  email varchar(255) NOT NULL,
  code_hash varchar(128) NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  used_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "IDX_email_login_codes_user_id" ON email_login_codes(user_id);
CREATE INDEX IF NOT EXISTS "IDX_email_login_codes_email" ON email_login_codes(email);
CREATE INDEX IF NOT EXISTS "IDX_email_login_codes_created_at" ON email_login_codes(created_at);

COMMIT;
