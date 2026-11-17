import { Router } from 'express';
import { db, nowIso } from '../db/index.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

settingsRouter.get('/', (req, res) => {
  const row = db.prepare('SELECT * FROM settings WHERE id = ?').get('singleton');
  res.json([row]); // Base44's Settings.list() returns an array with one row.
});

settingsRouter.put('/', requireAdmin, (req, res) => {
  const { auto_checkout_enabled, max_shift_duration, admin_notification_email } = req.body || {};
  const updates = {};
  if (auto_checkout_enabled !== undefined) updates.auto_checkout_enabled = auto_checkout_enabled ? 1 : 0;
  if (max_shift_duration !== undefined) updates.max_shift_duration = max_shift_duration;
  if (admin_notification_email !== undefined) updates.admin_notification_email = admin_notification_email;
  updates.updated_date = nowIso();

  const setClause = Object.keys(updates).map((k) => `${k} = @${k}`).join(', ');
  db.prepare(`UPDATE settings SET ${setClause} WHERE id = 'singleton'`).run(updates);
  res.json(db.prepare('SELECT * FROM settings WHERE id = ?').get('singleton'));
});
