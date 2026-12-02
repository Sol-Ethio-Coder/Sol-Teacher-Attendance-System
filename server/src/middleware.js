import jwt from 'jsonwebtoken';
import { User } from './models.js';

export async function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'Please sign in' });
  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const u = await User.findById(id).select('name role active').lean();
    if (!u || !u.active) return res.status(401).json({ message: 'Account disabled or removed' });
    req.user = { id: String(u._id), name: u.name, role: u.role };
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please sign in again' });
  }
}

export const requireAdmin = (req, res, next) =>
  req.user?.role === 'admin' ? next() : res.status(403).json({ message: 'Administrators only' });
