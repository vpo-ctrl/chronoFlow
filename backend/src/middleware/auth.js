import { db } from '../db/index.js';
import { verifyToken } from '../auth/tokens.js';

// Populates req.user from the Bearer token. Every entity route after this
// relies on req.user.email / req.user.role for authorization — never on a
// client-supplied email, unlike the Base44 frontend's filter-by-email calls.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'auth_required' });
  }
  try {
    const payload = verifyToken(token);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(payload.sub);
    if (!user || user.status !== 'active') {
      return res.status(401).json({ error: 'auth_required' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'auth_required' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'forbidden' });
  }
  next();
}
