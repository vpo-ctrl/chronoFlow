import { Router } from 'express';
import bcrypt from 'bcrypt';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../db/index.js';
import { signToken } from '../auth/tokens.js';
import { requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Replaces the password check in /login: Google verifies who the person is,
// we only decide whether that email is one of our known employees.
authRouter.get('/google/start', (_req, res) => {
  const url = googleClient.generateAuthUrl({
    scope: ['openid', 'email', 'profile'],
    prompt: 'select_account',
  });
  res.redirect(url);
});

authRouter.get('/google/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.redirect(`${FRONTEND_URL}/login?error=auth_failed`);
  }
  try {
    const { tokens } = await googleClient.getToken(code);
    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const email = (payload.email || '').toLowerCase();

    const user = db.prepare('SELECT * FROM users WHERE email = ? AND status = ?').get(email, 'active');
    if (!user) {
      return res.redirect(`${FRONTEND_URL}/login?error=not_registered`);
    }
    const token = signToken(user);
    res.redirect(`${FRONTEND_URL}/login?token=${token}`);
  } catch (err) {
    console.error('Google OAuth callback failed:', err.message);
    res.redirect(`${FRONTEND_URL}/login?error=auth_failed`);
  }
});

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
