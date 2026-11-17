-- ChronoFlow standalone schema. Mirrors the Base44 entity shapes so the
-- existing frontend (base44.entities.*) can be rewired with minimal changes.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,              -- NULL until the employee sets a password (invite flow)
  full_name TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  employee_id TEXT,
  work_location TEXT,
  workweek_type TEXT NOT NULL DEFAULT '5_day_workweek' CHECK (workweek_type IN ('5_day_workweek', '6_day_workweek')),
  weekly_rest_day TEXT NOT NULL DEFAULT 'saturday' CHECK (weekly_rest_day IN
    ('sunday','monday','tuesday','wednesday','thursday','friday','saturday')),
  created_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS time_entries (
  id TEXT PRIMARY KEY,
  check_in TEXT NOT NULL,
  check_out TEXT,
  duration_hours REAL,
  notes TEXT DEFAULT '',
  check_in_latitude REAL,
  check_in_longitude REAL,
  check_in_address TEXT,
  employee_email TEXT,             -- set when an admin creates/assigns on behalf of someone
  employee_name TEXT,
  created_by TEXT NOT NULL,        -- email of the user who owns/created this entry
  created_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Enforces "one open shift per employee" at the database level.
-- This is the fix for the original zombie-session bug class: it was only
-- ever checked client-side before, so two near-simultaneous check-ins (or a
-- stale tab) could both succeed.
CREATE UNIQUE INDEX IF NOT EXISTS idx_time_entries_one_open_shift
  ON time_entries (COALESCE(employee_email, created_by))
  WHERE check_out IS NULL;

CREATE INDEX IF NOT EXISTS idx_time_entries_created_by ON time_entries (created_by);
CREATE INDEX IF NOT EXISTS idx_time_entries_employee_email ON time_entries (employee_email);
CREATE INDEX IF NOT EXISTS idx_time_entries_check_in ON time_entries (check_in);

CREATE TABLE IF NOT EXISTS time_update_requests (
  id TEXT PRIMARY KEY,
  time_entry_id TEXT NOT NULL,
  employee_email TEXT NOT NULL,
  employee_name TEXT,
  original_check_in TEXT,
  original_check_out TEXT,
  requested_check_in TEXT NOT NULL,
  requested_check_out TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_by TEXT NOT NULL,
  created_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_tur_employee_email ON time_update_requests (employee_email);
CREATE INDEX IF NOT EXISTS idx_tur_status ON time_update_requests (status);

-- Singleton settings row (app-wide, not per-user).
CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY DEFAULT 'singleton',
  auto_checkout_enabled INTEGER NOT NULL DEFAULT 0,
  max_shift_duration REAL NOT NULL DEFAULT 12,
  admin_notification_email TEXT,
  updated_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

INSERT OR IGNORE INTO settings (id, auto_checkout_enabled, max_shift_duration)
  VALUES ('singleton', 0, 12);

-- Audit trail for admin overrides (create/update/delete on behalf of someone
-- else). Nothing in the Base44 original tracked this explicitly.
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  details TEXT,
  created_date TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
