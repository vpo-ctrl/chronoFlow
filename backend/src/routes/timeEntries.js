import { Router } from 'express';
import { db, newId, nowIso } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

export const timeEntriesRouter = Router();
timeEntriesRouter.use(requireAuth);

function ownerEmail(row) {
  return row.employee_email || row.created_by;
}

// Mirrors the Base44 TimeEntry RLS: read your own entries (created_by or
// assigned employee_email), admins read everything.
function readScope(user) {
  if (user.role === 'admin') return { clause: '1=1', params: [] };
  return {
    clause: '(created_by = ? OR employee_email = ?)',
    params: [user.email, user.email],
  };
}

function applySort(sort) {
  if (sort === '-check_in') return 'ORDER BY check_in DESC';
  if (sort === 'check_in') return 'ORDER BY check_in ASC';
  if (sort === '-created_date') return 'ORDER BY created_date DESC';
  return 'ORDER BY check_in DESC';
}

// GET /api/entities/TimeEntry?sort=-check_in&limit=100
timeEntriesRouter.get('/', (req, res) => {
  const { clause, params } = readScope(req.user);
  const limit = Math.min(Number(req.query.limit) || 100, 2000);
  const sql = `SELECT * FROM time_entries WHERE ${clause} ${applySort(req.query.sort)} LIMIT ?`;
  const rows = db.prepare(sql).all(...params, limit);
  res.json(rows);
});

// POST /api/entities/TimeEntry/filter  { filter: {...}, sort, limit }
// Supports the subset of Base44-style filters the frontend actually uses:
// created_by, employee_email, and check_out: { $exists: false }.
timeEntriesRouter.post('/filter', (req, res) => {
  const { filter = {}, sort, limit } = req.body || {};
  const { clause, params } = readScope(req.user);
  const extra = [];
  const extraParams = [];

  if (filter.created_by) {
    extra.push('created_by = ?');
    extraParams.push(filter.created_by);
  }
  if (filter.employee_email) {
    extra.push('employee_email = ?');
    extraParams.push(filter.employee_email);
  }
  if (filter.check_out && filter.check_out.$exists === false) {
    extra.push('check_out IS NULL');
  }

  const whereExtra = extra.length ? `AND ${extra.join(' AND ')}` : '';
  const max = Math.min(Number(limit) || 100, 2000);
  const sql = `SELECT * FROM time_entries WHERE ${clause} ${whereExtra} ${applySort(sort)} LIMIT ?`;
  const rows = db.prepare(sql).all(...params, ...extraParams, max);
  res.json(rows);
});

// POST /api/entities/TimeEntry  (check-in)
timeEntriesRouter.post('/', (req, res) => {
  const body = req.body || {};
  const assigningOther = body.employee_email && body.employee_email !== req.user.email;
  if (assigningOther && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'forbidden' });
  }

  const id = newId();
  const ts = nowIso();
  try {
    db.prepare(
      `INSERT INTO time_entries
        (id, check_in, notes, check_in_latitude, check_in_longitude, check_in_address,
         employee_email, employee_name, created_by, created_date, updated_date)
       VALUES (@id, @check_in, @notes, @lat, @lng, @addr, @employee_email, @employee_name, @created_by, @ts, @ts)`
    ).run({
      id,
      check_in: body.check_in || ts,
      notes: body.notes || '',
      lat: body.check_in_latitude ?? null,
      lng: body.check_in_longitude ?? null,
      addr: body.check_in_address || null,
      employee_email: body.employee_email || null,
      employee_name: body.employee_name || '',
      created_by: req.user.email,
      ts,
    });
  } catch (err) {
    // Hits the partial unique index -> an open shift already exists for this
    // employee. This is the atomic version of the check the old frontend did
    // non-atomically before every check-in.
    if (String(err.message).includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'shift_already_open' });
    }
    throw err;
  }

  const row = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(id);
  res.status(201).json(row);
});

// PUT /api/entities/TimeEntry/:id  (check-out, corrections, admin edits)
timeEntriesRouter.put('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'not_found' });

  const isOwner = row.created_by === req.user.email;
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'forbidden' });
  }

  const body = req.body || {};
  const fields = ['check_in', 'check_out', 'duration_hours', 'notes', 'employee_email', 'employee_name'];
  const updates = {};
  for (const f of fields) {
    if (body[f] !== undefined) updates[f] = body[f];
  }
  updates.updated_date = nowIso();

  const setClause = Object.keys(updates).map((k) => `${k} = @${k}`).join(', ');
  try {
    db.prepare(`UPDATE time_entries SET ${setClause} WHERE id = @id`).run({ ...updates, id: row.id });
  } catch (err) {
    if (String(err.message).includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'shift_already_open' });
    }
    throw err;
  }

  if (req.user.role === 'admin' && !isOwner) {
    db.prepare(
      `INSERT INTO audit_log (actor_email, action, entity, entity_id, details) VALUES (?, 'update', 'TimeEntry', ?, ?)`
    ).run(req.user.email, row.id, JSON.stringify(updates));
  }

  res.json(db.prepare('SELECT * FROM time_entries WHERE id = ?').get(row.id));
});

// DELETE /api/entities/TimeEntry/:id — admins only, matches Base44 RLS.
timeEntriesRouter.delete('/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM time_entries WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'not_found' });
  db.prepare('DELETE FROM time_entries WHERE id = ?').run(row.id);
  db.prepare(
    `INSERT INTO audit_log (actor_email, action, entity, entity_id) VALUES (?, 'delete', 'TimeEntry', ?)`
  ).run(req.user.email, row.id);
  res.json({ ok: true });
});
