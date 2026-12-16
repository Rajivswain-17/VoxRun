import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';

// Express reuses database connections across requests.
export const db = new Pool({
  host: '127.0.0.1',
  port: Number(process.env.VOXRUN_DB_PORT ?? 5433),
  database: 'voxrun',
  user: 'voxrun',
  password: process.env.VOXRUN_DB_PASSWORD,
  connectionTimeoutMillis: 5000,
});

db.on('error', (error) => console.error('Idle database connection lost', error.message));

export async function initializeDatabase() {
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await db.query(schema);
}
