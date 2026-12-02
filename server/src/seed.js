import bcrypt from 'bcryptjs';
import { User } from './models.js';

export async function ensureAdmin() {
  if (await User.estimatedDocumentCount()) return;
  const email = (process.env.ADMIN_EMAIL || 'admin@school.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe@12345';
  await User.create({ name: process.env.ADMIN_NAME || 'Administrator', email, role: 'admin', passwordHash: await bcrypt.hash(password, 12) });
  console.log(`Created first admin account: ${email}  (change the password after signing in)`);
}
