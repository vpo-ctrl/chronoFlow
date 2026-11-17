import { Router } from 'express';
import { db, nowIso } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { toPublicUser } from './auth.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

// Admin-only, matching Base44 (regular users never call User.list() directly
// in the frontend; MyHours/AdminDashboard fall back to building a list from
// entries when this fails for a non-admin).
usersRouter.get('/', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY full_name').all();
  res.json(rows.map(toPublicUser));
});

usersRouter.put('/:id', requireAdmin, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'not_found' });

  const fields = ['role', 'display_name', 'work_location', 'workweek_type', 'weekly_rest_day', 'employee_id', 'status'];
  const updates = {};
  for (const f of fields) {
    if (req.body?.[f] !== undefined) updates[f] = req.body[f];
  }
  updates.updated_date = nowIso();

  const setClause = Object.keys(updates).map((k) => `${k} = @${k}`).join(', ');
  db.prepare(`UPDATE users SET ${setClause} WHERE id = @id`).run({ ...updates, id: row.id });

  db.prepare(
    `INSERT INTO audit_log (actor_email, action, entity, entity_id, details) VALUES (?, 'update', 'User', ?, ?)`
  ).run(req.user.email, row.id, JSON.stringify(updates));

  res.json(toPublicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.id)));
});
