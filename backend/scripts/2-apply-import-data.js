// Phase 2: loads better-sqlite3 only — no csv-parse in this process at all.
// Reads the plain JSON staged by scripts/1-prepare-import-data.js and
// inserts it. Run scripts/migrate.js first for a clean schema.
import { readFileSync } from 'node:fs';
import { db } from '../src/db/index.js';

const staged = JSON.parse(readFileSync('/home/alon/projects/chronoflow/backend/data/import-staged.json', 'utf8'));

db.prepare(
  `UPDATE settings SET auto_checkout_enabled = ?, max_shift_duration = ?, admin_notification_email = ? WHERE id = 'singleton'`
).run(staged.settings.auto_checkout_enabled, staged.settings.max_shift_duration, staged.settings.admin_notification_email);

const insertUser = db.prepare(
  `INSERT INTO users (id, email, full_name, display_name, role, status, employee_id, work_location, workweek_type, weekly_rest_day)
   VALUES (lower(hex(randomblob(12))), @email, @display_name, @display_name, @role, @status, @employee_id, @work_location, @workweek_type, @weekly_rest_day)`
);
for (const u of staged.users) insertUser.run(u);

const insertEntry = db.prepare(
  `INSERT INTO time_entries
    (id, check_in, check_out, duration_hours, notes, check_in_latitude, check_in_longitude, check_in_address,
     employee_email, employee_name, created_by, created_date, updated_date)
   VALUES (@id, @check_in, @check_out, @duration_hours, @notes, @lat, @lng, @addr, @employee_email, @employee_name, @created_by, @created_date, @updated_date)`
);
for (const e of staged.entries) insertEntry.run(e);

const insertRequest = db.prepare(
  `INSERT INTO time_update_requests
    (id, time_entry_id, employee_email, employee_name, original_check_in, original_check_out,
     requested_check_in, requested_check_out, reason, status, created_by, created_date, updated_date)
   VALUES (@id, @time_entry_id, @employee_email, @employee_name, @original_check_in, @original_check_out,
     @requested_check_in, @requested_check_out, @reason, @status, @created_by, @created_date, @updated_date)`
);
for (const r of staged.requests) insertRequest.run(r);

console.log('Applied:', staged.summary);
console.log('users in db:', db.prepare('SELECT COUNT(*) c FROM users').get().c);
console.log('entries in db:', db.prepare('SELECT COUNT(*) c FROM time_entries').get().c);
console.log('requests in db:', db.prepare('SELECT COUNT(*) c FROM time_update_requests').get().c);
