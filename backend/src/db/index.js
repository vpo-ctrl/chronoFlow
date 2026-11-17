import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.CHRONOFLOW_DB_PATH || path.join(__dirname, '..', '..', 'data', 'chronoflow.db');

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function newId() {
  // 24-char lowercase hex, same shape as the Base44 record ids so imported
  // rows keep their original ids without collision risk.
  return [...crypto.getRandomValues(new Uint8Array(12))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function nowIso() {
  return new Date().toISOString().replace('Z', '000Z');
}
