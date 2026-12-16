CREATE TABLE IF NOT EXISTS runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic text NOT NULL CHECK (char_length(btrim(topic)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Phase 2 has one initial dispatch per run. Each retry keeps the same ID.
CREATE TABLE IF NOT EXISTS outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL UNIQUE REFERENCES runs(id),
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);

CREATE INDEX IF NOT EXISTS outbox_due ON outbox (available_at, id)
  WHERE published_at IS NULL;

-- Backfill Phase 1 runs when upgrading an existing database.
INSERT INTO outbox (run_id)
SELECT id FROM runs WHERE status = 'pending'
ON CONFLICT (run_id) DO NOTHING;
