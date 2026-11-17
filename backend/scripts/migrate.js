import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../src/db/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schema = readFileSync(path.join(__dirname, '..', 'src', 'db', 'schema.sql'), 'utf8');

db.exec(schema);
console.log('Migration applied.');
