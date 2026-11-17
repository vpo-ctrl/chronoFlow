// Seeds users from the Base44 users export. Run after `npm run migrate`.
// Usage: node scripts/seed-users.js /path/to/ChronoFlow-users.csv
import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { db, newId } from '../src/db/index.js';

const csvPath = process.argv[2];
if (!csvPath) {
  console.error('Usage: node scripts/seed-users.js /path/to/ChronoFlow-users.csv');
  process.exit(1);
}

const rows = parse(readFileSync(csvPath, 'utf8'), { columns: true });

const insert = db.prepare(`
  INSERT INTO users
    (id, email, full_name, display_name, role, status, employee_id, work_location, workweek_type, weekly_rest_day, created_date, updated_date)
  VALUES (@id, @email, @full_name, @display_name, @role, @status, @employee_id, @work_location, @workweek_type, @weekly_rest_day, @created_date, @updated_date)
  ON CONFLICT(email) DO UPDATE SET
    full_name=excluded.full_name, display_name=excluded.display_name, role=excluded.role,
    status=excluded.status, employee_id=excluded.employee_id, work_location=excluded.work_location,
    workweek_type=excluded.workweek_type, weekly_rest_day=excluded.weekly_rest_day
`);

const insertAll = db.transaction((records) => {
  for (const r of records) {
    insert.run({
      id: newId(),
      email: r.email.toLowerCase(),
      full_name: r.full_name || '',
      display_name: r.display_name || '',
      role: r.role === 'admin' ? 'admin' : 'user',
      status: r.status === 'active' ? 'active' : 'disabled',
      employee_id: r.employee_id || null,
      work_location: r.work_location || null,
      workweek_type: r.workweek_type || '5_day_workweek',
      weekly_rest_day: r.weekly_rest_day || 'saturday',
      created_date: r.created_date || new Date().toISOString(),
      updated_date: r.updated_date || new Date().toISOString(),
    });
  }
});

insertAll(rows);
console.log(`Seeded ${rows.length} users. No passwords set — each user needs an invite/reset link before first login.`);
