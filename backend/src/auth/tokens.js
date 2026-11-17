import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET;
if (!SECRET) {
  throw new Error('JWT_SECRET is required (set it in .env, never hardcode it)');
}

export function signToken(user) {
  return jwt.sign({ sub: user.email, role: user.role }, SECRET, { expiresIn: '30d' });
}

export function verifyToken(token) {
  return jwt.verify(token, SECRET);
}
