import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { query, transaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { issueSession, clearSession } from '../middleware/auth.js';
import { findByEmail, publicUser, createToken, consumeToken } from '../models/userModel.js';
import { sendLinkEmail } from '../services/mailer.js';
import { logActivity } from '../services/events.js';
import { getSettings } from '../services/settings.js';

const ROUNDS = 12;
export const hashPassword = (p) => bcrypt.hash(p, ROUNDS);
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', ROUNDS);

async function sendVerification(user) {
  const token = await createToken(user.id, 'verify_email', 48);
  return sendLinkEmail(user.email, 'Verify your email', 'Welcome to CareerAI. Confirm your email address to finish setting up your account.', `${env.clientUrl}/verify-email?token=${token}`);
}

export async function register(req, res) {
  if (!(await getSettings()).registration_enabled) throw new ApiError(403, 'Registration is currently closed', 'REGISTRATION_CLOSED');
  const { full_name, email, password, role } = req.body; // role is restricted by the route validator; never admin
  if (await findByEmail(email)) throw new ApiError(409, 'An account with this email already exists', 'EMAIL_TAKEN', { email: 'Already registered' });
  const password_hash = await hashPassword(password);
  const id = await transaction(async (c) => {
    const r = await query('INSERT INTO users (full_name, email, password_hash, role) VALUES (?,?,?,?)', [full_name, email, password_hash, role], c);
    await query('INSERT INTO student_profiles (user_id) VALUES (?)', [r.insertId], c);
    await logActivity(r.insertId, 'register', 'Created an account', c);
    return r.insertId;
  });
  const user = { id, full_name, email, role, token_version: 0 };
  await sendVerification(user);
  if (env.requireVerification) return ok(res, { user: null, verification_required: true }, 201);
  ok(res, { user: publicUser(user), ...issueSession(req, res, user) }, 201);
}

const signIn = (adminOnly) => async (req, res) => {
  const { email, password } = req.body;
  const user = await findByEmail(email);
  const valid = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !valid || (adminOnly && user.role !== 'admin')) throw new ApiError(401, 'Incorrect email or password', 'BAD_CREDENTIALS');
  if (!user.is_active) throw new ApiError(403, 'This account has been deactivated. Please contact support.', 'INACTIVE');
  if (env.requireVerification && !user.email_verified_at) throw new ApiError(403, 'Please verify your email before signing in', 'EMAIL_NOT_VERIFIED');
  await query('UPDATE users SET last_login_at = NOW(), last_active_at = NOW() WHERE id = ?', [user.id]);
  await logActivity(user.id, 'login', 'Signed in');
  ok(res, { user: publicUser(user), ...issueSession(req, res, user) });
};
export const login = signIn(false);
export const adminLogin = signIn(true);

export function logout(req, res) {
  clearSession(res);
  ok(res, { message: 'Signed out' });
}
export const me = (req, res) => ok(res, { user: publicUser(req.user) });

export async function forgotPassword(req, res) {
  const user = await findByEmail(req.body.email);
  if (user?.is_active) {
    const token = await createToken(user.id, 'reset_password', 1);
    // Not awaited: response time must not reveal whether the account exists.
    sendLinkEmail(user.email, 'Reset your password', 'We received a request to reset your CareerAI password. This link works for 1 hour.', `${env.clientUrl}/reset-password?token=${token}`);
  }
  ok(res, { message: 'If that email is registered, a reset link is on its way.' });
}

export async function resetPassword(req, res) {
  const userId = await consumeToken(req.body.token, 'reset_password');
  if (!userId) throw new ApiError(400, 'This reset link is invalid or has expired', 'BAD_TOKEN');
  await query('UPDATE users SET password_hash = ?, token_version = token_version + 1, email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?', [await hashPassword(req.body.password), userId]);
  clearSession(res);
  ok(res, { message: 'Password updated. Please sign in.' });
}

export async function verifyEmail(req, res) {
  const userId = await consumeToken(req.body.token, 'verify_email');
  if (!userId) throw new ApiError(400, 'This verification link is invalid or has expired', 'BAD_TOKEN');
  await query('UPDATE users SET email_verified_at = NOW() WHERE id = ?', [userId]);
  ok(res, { message: 'Email verified' });
}

export async function resendVerification(req, res) {
  const user = await findByEmail(req.body.email);
  if (user && !user.email_verified_at) sendVerification(user).catch((e) => console.error('Verification email failed:', e.message));
  ok(res, { message: 'If that account needs verification, a new link has been sent.' });
}

export async function changePassword(req, res) {
  const user = await findByEmail(req.user.email);
  if (!(await bcrypt.compare(req.body.current_password, user.password_hash)))
    throw new ApiError(422, 'Current password is incorrect', 'VALIDATION_ERROR', { current_password: 'Incorrect password' });
  await query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await hashPassword(req.body.password), user.id]);
  ok(res, { message: 'Password changed', ...issueSession(req, res, { ...user, token_version: user.token_version + 1 }) });
}
