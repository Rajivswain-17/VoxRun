import express, { type ErrorRequestHandler } from 'express';
import { db, initializeDatabase } from './db.ts';

const app = express();
app.use(express.json({ limit: '16kb' }));

app.post('/runs', async (req, res) => {
  const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  if (!topic || topic.includes('\0') || Array.from(topic).length > 500) {
    return res.status(400).json({ error: 'Enter a topic between 1 and 500 characters.' });
  }

  // One SQL statement commits both inserts together, even if Redis is offline.
  const result = await db.query(
    `WITH created AS (
       INSERT INTO runs (topic) VALUES ($1) RETURNING id, topic, status, created_at
     ), scheduled AS (
       INSERT INTO outbox (run_id) SELECT id FROM created RETURNING run_id
     )
     SELECT created.* FROM created JOIN scheduled ON scheduled.run_id = created.id`,
    [topic],
  );
  const run = result.rows[0];
  res.location('/runs/' + run.id).status(201).json(run);
});

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

app.get('/runs/:id', async (req, res) => {
  const id = req.params.id;
  if (!uuid.test(id)) {
    return res.status(400).json({ error: 'Expected a UUID for the run ID.' });
  }

  const result = await db.query(
    'SELECT id, topic, status, created_at FROM runs WHERE id = $1',
    [id],
  );
  if (!result.rows.length) {
    return res.status(404).json({ error: 'Run not found.' });
  }
  res.json(result.rows[0]);
});

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ error: 'Invalid request body.' });
  }
  console.error('Request failed', error.code);
  res.status(500).json({ error: 'Could not process the run.' });
};
app.use(handleError);

// Start accepting requests only after PostgreSQL is ready.
await initializeDatabase();
const port = Number(process.env.PORT ?? 3000);
app.listen(port, '127.0.0.1', () => console.log('VoxRun listening on port', port));
