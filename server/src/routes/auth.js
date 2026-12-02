import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { User, logActivity } from '../models.js';
import { auth, requireAdmin } from '../middleware.js';

const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '30d' });
const pub = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, active: u.active });
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export const authRouter = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts. Try again in 15 minutes.' } });

authRouter.post('/login', limiter, async (req, res) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  const password = String(req.body.password || '');
  const u = await User.findOne({ email });
  if (!u || !u.active || !(await bcrypt.compare(password, u.passwordHash)))
    return res.status(401).json({ message: 'Invalid email or password' });
  res.json({ token: sign(u), user: pub(u) });
});

authRouter.get('/me', auth, async (req, res) => res.json(pub(await User.findById(req.user.id))));

authRouter.post('/change-password', auth, async (req, res) => {
  const { current = '', next = '' } = req.body;
  const u = await User.findById(req.user.id);
  if (!(await bcrypt.compare(String(current), u.passwordHash))) return res.status(400).json({ message: 'Current password is incorrect' });
  if (String(next).length < 8) return res.status(400).json({ message: 'New password must be at least 8 characters' });
  u.passwordHash = await bcrypt.hash(String(next), 12);
  await u.save();
  res.json({ ok: true });
});

// ---- Admin: manage teacher/admin accounts ----
export const usersRouter = Router();
usersRouter.use(auth, requireAdmin);

usersRouter.get('/', async (_req, res) => res.json((await User.find().sort({ createdAt: 1 }).lean()).map(pub)));

usersRouter.post('/', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').toLowerCase().trim();
  const password = String(req.body.password || '');
  if (!name) return res.status(400).json({ message: 'Name is required' });
  if (!emailOk(email)) return res.status(400).json({ message: 'Enter a valid email' });
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
  const u = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), role: req.body.role === 'admin' ? 'admin' : 'teacher' });
  await logActivity(req.user, `Created account for ${name}`);
  res.status(201).json(pub(u));
});

usersRouter.put('/:id', async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: 'User not found' });
  const self = String(u._id) === req.user.id;
  if (req.body.name) u.name = String(req.body.name).trim();
  if (req.body.email && emailOk(String(req.body.email))) u.email = String(req.body.email).toLowerCase().trim();
  if (!self && req.body.role) u.role = req.body.role === 'admin' ? 'admin' : 'teacher';
  if (!self && typeof req.body.active === 'boolean') u.active = req.body.active;
  if (req.body.password) {
    if (String(req.body.password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    u.passwordHash = await bcrypt.hash(String(req.body.password), 12);
  }
  await u.save();
  res.json(pub(u));
});

usersRouter.delete('/:id', async (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ message: 'You cannot delete your own account' });
  await User.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});
