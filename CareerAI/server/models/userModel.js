import { createHash, randomBytes } from 'node:crypto';
import { query, queryOne } from '../config/db.js';

const hash = (t) => createHash('sha256').update(t).digest('hex');

export const findByEmail = (email) => queryOne('SELECT * FROM users WHERE email = ?', [email]);
export const publicUser = (u) => ({ id: u.id, full_name: u.full_name, email: u.email, role: u.role, email_verified: Boolean(u.email_verified_at) });

export async function createToken(userId, purpose, hours) {
  const token = randomBytes(32).toString('hex');
  await query('DELETE FROM user_tokens WHERE user_id = ? AND purpose = ?', [userId, purpose]);
  await query('INSERT INTO user_tokens (user_id, purpose, token_hash, expires_at) VALUES (?,?,?, NOW() + INTERVAL ? HOUR)', [userId, purpose, hash(token), hours]);
  return token;
}
/** Marks the token used and returns its user id, or null. Atomic, so a token works only once. */
export async function consumeToken(token, purpose) {
  const h = hash(token);
  const r = await query('UPDATE user_tokens SET used_at = NOW() WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > NOW()', [h, purpose]);
  return r.affectedRows ? (await queryOne('SELECT user_id FROM user_tokens WHERE token_hash = ?', [h])).user_id : null;
}
