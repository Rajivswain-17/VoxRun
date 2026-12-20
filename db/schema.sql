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

CREATE TABLE IF NOT EXISTS run_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES runs(id),
  step_name text NOT NULL CHECK (step_name ~ '[^[:space:]]'),
  step_order integer NOT NULL CHECK (step_order > 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  input jsonb,
  output jsonb,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  error text,
  started_at timestamptz,
  completed_at timestamptz,
  UNIQUE (run_id, step_name),
  UNIQUE (run_id, step_order),
  CHECK (status <> 'completed' OR (
    output IS NOT NULL AND output <> 'null'::jsonb AND completed_at IS NOT NULL
  )),
  CHECK (completed_at >= started_at)
);

-- Existing Phase 3.2 databases also need the durable retry deadline.
ALTER TABLE run_steps ADD COLUMN IF NOT EXISTS retry_at timestamptz;
