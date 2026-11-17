import { Router } from 'express';
import bcrypt from 'bcrypt';
import { db } from '../db/index.js';
import { signToken } from '../auth/tokens.js';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase());
  if (!user || !user.password_hash || user.status !== 'active') {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  if (!bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  const token = signToken(user);
  res.json({ token, user: toPublicUser(user) });
});

// Stateless JWT: logout is a client-side token discard. No server state to clear.
authRouter.post('/logout', (req, res) => {
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json(toPublicUser(req.user));
});

export function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    display_name: user.display_name,
    role: user.role,
    employee_id: user.employee_id,
    work_location: user.work_location,
    workweek_type: user.workweek_type,
    weekly_rest_day: user.weekly_rest_day,
  };
}
