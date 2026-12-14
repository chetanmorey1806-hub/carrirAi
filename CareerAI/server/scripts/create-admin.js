// Usage: npm run create-admin   (admins can only be created here or promoted by another admin)
import readline from 'node:readline';
import { pool, query } from '../config/db.js';
import { hashPassword } from '../controllers/authController.js';

const rl = readline.createInterface({ input: process.stdin });
const lines = rl[Symbol.asyncIterator](); // works for typed and piped input
const ask = async (q) => { process.stdout.write(q); return (await lines.next()).value ?? ''; };
try {
  const name = (await ask('Full name: ')).trim();
  const email = (await ask('Email: ')).trim().toLowerCase();
  const password = await ask('Password (min 10 characters, shown while typing): ');
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 10 || Buffer.byteLength(password) > 72) throw new Error('Enter a name, a valid email and a password of 10-72 characters.');
  const [existing] = await query('SELECT id FROM users WHERE email = ?', [email]);
  if (existing) throw new Error('That email is already registered. Promote it from Admin > Users instead.');
  const r = await query("INSERT INTO users (full_name, email, password_hash, role, email_verified_at) VALUES (?,?,?,'admin',NOW())", [name, email, await hashPassword(password)]);
  await query('INSERT INTO student_profiles (user_id) VALUES (?)', [r.insertId]);
  console.log('Admin created. Sign in at /admin/login');
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await pool.end();
}
