// Phase 1 of the import: pure CSV parsing + decision logic, no DB module
// loaded at all. Writes a plain JSON intermediate file. Kept in a separate
// process from phase 2 because loading better-sqlite3 and parsing these
// (large, Hebrew/Arabic-heavy) CSVs in the same Node process reliably
// crashes this environment's Node/better-sqlite3 build.
import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';

const EXPORT_DIR = '/home/alon/media/inbound/openclaw-staged-66c41167-66bd-4ec5-b3b2-b3044e5cd6e8';
const DECISIONS_CSV = '/home/alon/Downloads/employee-decisions - Decision.csv';
const DROP_OPEN_SHIFTS_FOR = new Set(['slqa.daemenuranga97@gmail.com']);

function loadCsv(path) {
  return parse(readFileSync(path, 'utf8'), { columns: true });
}

const decisions = loadCsv(DECISIONS_CSV);
const baseUsers = loadCsv(`${EXPORT_DIR}/input-ChronoFlow-users---c30c7348-b8aa-4a5d-8023-5c1670ab9a6c.csv`);
const timeEntries = loadCsv(`${EXPORT_DIR}/input-TimeEntry_export---31725eaa-7d60-49d2-a95f-2a05c740c3e8.csv`);
const timeUpdateRequests = loadCsv(`${EXPORT_DIR}/input-TimeUpdateRequest_export---819da3f7-9480-4fdc-93d5-437148087127.csv`);
const settingsRows = loadCsv(`${EXPORT_DIR}/input-Settings_export---c8c1e142-d5fb-42e1-81f7-084504c2c116.csv`);

const decisionByEmail = new Map(decisions.map((d) => [d.Email.toLowerCase(), d]));
const baseUserByEmail = new Map(baseUsers.map((u) => [u.email.toLowerCase(), u]));
const deleteEmails = new Set(decisions.filter((d) => d.Decision === 'Delete user').map((d) => d.Email.toLowerCase()));
const adminEmails = new Set(decisions.filter((d) => (d['Notes (e.g. merge with another email)'] || '').trim() === 'Admin User').map((d) => d.Email.toLowerCase()));

const users = [];
for (const [email, decision] of decisionByEmail.entries()) {
  if (deleteEmails.has(email)) continue;
  const u = baseUserByEmail.get(email);
  users.push({
    email,
    display_name: decision['Name on record'] || email,
    role: adminEmails.has(email) ? 'admin' : 'user',
    status: decision.Decision === 'Active user' ? 'active' : 'disabled',
    employee_id: u?.employee_id || null,
    work_location: u?.work_location || null,
    workweek_type: u?.workweek_type || '5_day_workweek',
    weekly_rest_day: u?.weekly_rest_day || 'saturday',
  });
}

const entries = [];
let entriesSkippedDeletedUser = 0;
let entriesSkippedDroppedOpenShift = 0;
const importedEntryIds = new Set();

for (const e of timeEntries) {
  const owner = (e.employee_email || e.created_by).toLowerCase();
  if (deleteEmails.has(owner)) {
    entriesSkippedDeletedUser++;
    continue;
  }
  const isOpen = !e.check_out;
  if (isOpen && DROP_OPEN_SHIFTS_FOR.has(owner)) {
    entriesSkippedDroppedOpenShift++;
    continue;
  }
  entries.push({
    id: e.id,
    check_in: e.check_in,
    check_out: e.check_out || null,
    duration_hours: e.duration_hours ? Number(e.duration_hours) : null,
    notes: e.notes || '',
    lat: e.check_in_latitude ? Number(e.check_in_latitude) : null,
    lng: e.check_in_longitude ? Number(e.check_in_longitude) : null,
    addr: e.check_in_address || null,
    employee_email: e.employee_email || null,
    employee_name: e.employee_name || '',
    created_by: e.created_by,
    created_date: e.created_date,
    updated_date: e.updated_date,
  });
  importedEntryIds.add(e.id);
}

const requests = [];
let requestsSkipped = 0;
for (const r of timeUpdateRequests) {
  const owner = r.employee_email.toLowerCase();
  const entryStillExists = r.time_entry_id === 'new_entry' || importedEntryIds.has(r.time_entry_id);
  if (deleteEmails.has(owner) || !entryStillExists) {
    requestsSkipped++;
    continue;
  }
  requests.push({
    id: r.id,
    time_entry_id: r.time_entry_id,
    employee_email: r.employee_email,
    employee_name: r.employee_name || '',
    original_check_in: r.original_check_in || null,
    original_check_out: r.original_check_out || null,
    requested_check_in: r.requested_check_in,
    requested_check_out: r.requested_check_out,
    reason: r.reason,
    status: r.status,
    created_by: r.created_by,
    created_date: r.created_date,
    updated_date: r.updated_date,
  });
}

const settings = settingsRows[0];
const output = {
  settings: {
    auto_checkout_enabled: settings.autoCheckoutEnabled === 'true' ? 1 : 0,
    max_shift_duration: Number(settings.maxShiftDuration) || 12,
    admin_notification_email: 'vpo@a-adir.com',
  },
  users,
  entries,
  requests,
  summary: {
    usersImported: users.length,
    usersSkippedDeleteList: deleteEmails.size,
    entriesImported: entries.length,
    entriesSkippedDeletedUser,
    entriesSkippedDroppedOpenShift,
    requestsImported: requests.length,
    requestsSkipped,
  },
};

writeFileSync('/home/alon/projects/chronoflow/backend/data/import-staged.json', JSON.stringify(output, null, 2));
console.log('Staged import data written.');
console.log(output.summary);
