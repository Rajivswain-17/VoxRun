import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

// Never replace a password that an existing database may already use.
const password = randomBytes(32).toString('hex');
writeFileSync('.env', 'VOXRUN_DB_PASSWORD=' + password + '\n', { flag: 'wx' });
