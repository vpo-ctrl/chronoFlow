import { Router } from 'express';
import { db, newId, nowIso } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { sendMail } from '../mail/mailer.js';

export const timeUpdateRequestsRouter = Router();
timeUpdateRequestsRouter.use(requireAuth);

function readScope(user) {
  if (user.role === 'admin') return { clause: '1=1', params: [] };
  return { clause: '(created_by = ? OR employee_email = ?)', params: [user.email, user.email] };
}

timeUpdateRequestsRouter.get('/', (req, res) => {
  const { clause, params } = readScope(req.user);
  const limit = Math.min(Number(req.query.limit) || 50, 500);
  const rows = db
    .prepare(`SELECT * FROM time_update_requests WHERE ${clause} ORDER BY created_date DESC LIMIT ?`)
    .all(...params, limit);
  res.json(rows);
});

timeUpdateRequestsRouter.post('/filter', (req, res) => {
  const { filter = {}, limit } = req.body || {};
  const { clause, params } = readScope(req.user);
  const extra = [];
  const extraParams = [];
  if (filter.employee_email) {
    extra.push('employee_email = ?');
    extraParams.push(filter.employee_email);
  }
  const whereExtra = extra.length ? `AND ${extra.join(' AND ')}` : '';
  const max = Math.min(Number(limit) || 50, 500);
  const rows = db
    .prepare(
      `SELECT * FROM time_update_requests WHERE ${clause} ${whereExtra} ORDER BY created_date DESC LIMIT ?`
    )
    .all(...params, ...extraParams, max);
  res.json(rows);
});

timeUpdateRequestsRouter.post('/', async (req, res) => {
  const body = req.body || {};
  if (!body.time_entry_id || !body.reason || !body.requested_check_in || !body.requested_check_out) {
    return res.status(400).json({ error: 'missing_required_fields' });
  }
  const id = newId();
  const ts = nowIso();
  db.prepare(
    `INSERT INTO time_update_requests
      (id, time_entry_id, employee_email, employee_name, original_check_in, original_check_out,
       requested_check_in, requested_check_out, reason, status, created_by, created_date, updated_date)
     VALUES (@id, @time_entry_id, @employee_email, @employee_name, @original_check_in, @original_check_out,
       @requested_check_in, @requested_check_out, @reason, 'pending', @created_by, @ts, @ts)`
  ).run({
    id,
    time_entry_id: body.time_entry_id,
    employee_email: req.user.email,
    employee_name: req.user.full_name || req.user.email,
    original_check_in: body.original_check_in || null,
    original_check_out: body.original_check_out || null,
    requested_check_in: body.requested_check_in,
    requested_check_out: body.requested_check_out,
    reason: body.reason,
    created_by: req.user.email,
    ts,
  });

  const adminEmail = db.prepare('SELECT admin_notification_email FROM settings WHERE id = ?').get('singleton')
    ?.admin_notification_email;
  if (adminEmail) {
    await sendMail({
      to: adminEmail,
      subject: `Time Update Request from ${req.user.full_name || req.user.email}`,
      html: `<p><strong>Employee:</strong> ${req.user.full_name || req.user.email}</p>
             <p><strong>Reason:</strong> ${body.reason}</p>`,
    }).catch((err) => console.error('sendMail failed:', err.message));
  }

  res.status(201).json(db.prepare('SELECT * FROM time_update_requests WHERE id = ?').get(id));
});

// PUT /api/entities/TimeUpdateRequest/:id — admin approve/reject, applies
// the requested times onto the underlying TimeEntry atomically.
timeUpdateRequestsRouter.put('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM time_update_requests WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'not_found' });

  const isOwner = row.created_by === req.user.email;
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'forbidden' });
  }

  const { status } = req.body || {};
  if (!['pending', 'approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'invalid_status' });
  }
  if (status !== 'pending' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'only_admin_can_decide' });
  }

  const applyAndUpdate = db.transaction(() => {
    db.prepare('UPDATE time_update_requests SET status = ?, updated_date = ? WHERE id = ?').run(
      status,
      nowIso(),
      row.id
    );
    if (status === 'approved' && row.time_entry_id && row.time_entry_id !== 'new_entry') {
      const checkOutIso = new Date(row.requested_check_out).toISOString();
      const checkInIso = new Date(row.requested_check_in).toISOString();
      const durationHours = (new Date(checkOutIso) - new Date(checkInIso)) / 3600000;
      db.prepare(
        'UPDATE time_entries SET check_in = ?, check_out = ?, duration_hours = ?, updated_date = ? WHERE id = ?'
      ).run(checkInIso, checkOutIso, durationHours, nowIso(), row.time_entry_id);
    } else if (status === 'approved' && row.time_entry_id === 'new_entry') {
      const id = newId();
      const ts = nowIso();
      const durationHours =
        (new Date(row.requested_check_out) - new Date(row.requested_check_in)) / 3600000;
      db.prepare(
        `INSERT INTO time_entries
          (id, check_in, check_out, duration_hours, employee_email, employee_name, created_by, created_date, updated_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        row.requested_check_in,
        row.requested_check_out,
        durationHours,
        row.employee_email,
        row.employee_name,
        row.employee_email,
        ts,
        ts
      );
    }
  });
  applyAndUpdate();

  res.json(db.prepare('SELECT * FROM time_update_requests WHERE id = ?').get(row.id));
});
