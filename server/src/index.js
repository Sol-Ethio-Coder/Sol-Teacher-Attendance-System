import 'dotenv/config';
import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ensureAdmin } from './seed.js';
import { authRouter, usersRouter } from './routes/auth.js';
import students from './routes/students.js';
import sessions from './routes/sessions.js';
import attendance from './routes/attendance.js';
import reports from './routes/reports.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('Missing JWT_SECRET (min 16 chars). Copy server/.env.example to server/.env and set it.');
  process.exit(1);
}

const app = express();
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: (o, cb) => cb(null, !o || origins.includes(o)) }));
app.use(express.json({ limit: '2mb' }));
app.use(mongoSanitize());
if (process.env.NODE_ENV !== 'test') app.use(morgan('tiny'));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/students', students);
app.use('/api/sessions', sessions);
app.use('/api/attendance', attendance);
app.use('/api', reports);
app.use('/api', (_req, res) => res.status(404).json({ message: 'Not found' }));

// Serve the built React app (production): one deployment = API + website + installable PWA
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  if (err.code === 11000) return res.status(409).json({ message: 'That value already exists (duplicate).' });
  if (err.name === 'CastError' || err.name === 'ValidationError') return res.status(400).json({ message: 'Invalid data sent' });
  console.error(err);
  res.status(500).json({ message: 'Server error' });
});

const port = process.env.PORT || 5000;
mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sol_attendance')
  .then(ensureAdmin)
  .then(() => app.listen(port, () => console.log(`Sol Attendance API running on http://localhost:${port}`)))
  .catch((e) => { console.error('Database connection failed:', e.message); process.exit(1); });
