BEGIN;

-- The back office (/manage, @bitbaum/adminkit): open and used invitations, and
-- the history of who was let in or removed. Column for column what
-- @bitbaum/accountkit's createManagerTables() describes; test/manage.test.ts
-- applies this file and runs the package's functions on it. Re-runnable.
-- Ids are users.id as text with no foreign key: a history row outlives the
-- account it names.
CREATE TABLE IF NOT EXISTS admin_invites (
  -- SHA-256 of the link's token; the token itself is never stored.
  token_hash text PRIMARY KEY,
  role text NOT NULL,
  invited_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_by text,
  used_at timestamptz
);

CREATE TABLE IF NOT EXISTS admin_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL,
  action text NOT NULL,
  target text,
  detail text
);

COMMIT;
