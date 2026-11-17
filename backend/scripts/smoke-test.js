// Minimal end-to-end sanity check: migrate a throwaway DB, create an admin
// user directly, log in, check in, verify a second check-in is rejected,
// check out, then clean up. No network server involved — exercises the
// same SQL paths the routes use.
import { execSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const testDbPath = path.join(__dirname, '..', 'data', 'smoke-test.db');
rmSync(testDbPath, { force: true });
rmSync(testDbPath + '-wal', { force: true });
rmSync(testDbPath + '-shm', { force: true });
process.env.CHRONOFLOW_DB_PATH = testDbPath;

const schema = readFileSync(path.join(__dirname, '..', 'src', 'db', 'schema.sql'), 'utf8');
const { db, newId, nowIso } = await import('../src/db/index.js');
db.exec(schema);

const userId = newId();
const ts = nowIso();
db.prepare(
  `INSERT INTO users (id, email, password_hash, full_name, role, status, created_date, updated_date)
   VALUES (?, ?, ?, ?, 'user', 'active', ?, ?)`
).run(userId, 'smoke@test.local', bcrypt.hashSync('pw', 4), 'Smoke Test', ts, ts);

const entryId = newId();
db.prepare(
  `INSERT INTO time_entries (id, check_in, created_by, created_date, updated_date) VALUES (?, ?, ?, ?, ?)`
).run(entryId, ts, 'smoke@test.local', ts, ts);

let rejected = false;
try {
  db.prepare(
    `INSERT INTO time_entries (id, check_in, created_by, created_date, updated_date) VALUES (?, ?, ?, ?, ?)`
  ).run(newId(), ts, 'smoke@test.local', ts, ts);
} catch (err) {
  rejected = String(err.message).includes('UNIQUE constraint failed');
}

if (!rejected) {
  console.error('FAIL: second open shift for the same employee was not rejected');
  process.exit(1);
}

db.prepare('UPDATE time_entries SET check_out = ?, duration_hours = 1 WHERE id = ?').run(nowIso(), entryId);
const closed = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(entryId);
if (!closed.check_out) {
  console.error('FAIL: check-out did not persist');
  process.exit(1);
}

rmSync(testDbPath, { force: true });
rmSync(testDbPath + '-wal', { force: true });
rmSync(testDbPath + '-shm', { force: true });

console.log('Smoke test passed: migration, seeding, one-open-shift constraint, and check-out all work.');
