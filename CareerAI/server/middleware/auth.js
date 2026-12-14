import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query, queryOne } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';

export const COOKIE = 'careerai_token';
const cookieOptions = () => ({
  httpOnly: true,
  secure: env.isProd || env.cookieSameSite === 'none',
  sameSite: env.cookieSameSite,
  path: '/api',
});

/** Browsers get an HttpOnly cookie. The Android app asks for a bearer token and keeps it in the Keystore. */
export function issueSession(req, res, user) {
  const token = jwt.sign({ sub: String(user.id), v: user.token_version }, env.jwtSecret, { expiresIn: `${env.jwtHours}h`, algorithm: 'HS256' });
  if (req.get('X-Client-Type') === 'mobile') return { token };
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: env.jwtHours * 3600_000 });
  return {};
}
export const clearSession = (res) => res.clearCookie(COOKIE, cookieOptions());

export async function authenticate(req, res, next) {
  const header = req.get('Authorization');
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : null;
  const token = bearer || req.cookies?.[COOKIE];
  if (!token) throw new ApiError(401, 'Please sign in to continue', 'UNAUTHENTICATED');

  // CSRF defence: cross-site forms cannot set custom headers, and CORS blocks scripts from other origins.
  if (!bearer && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-Requested-With') !== 'CareerAI')
    throw new ApiError(403, 'Request blocked', 'CSRF');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw new ApiError(401, 'Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
  }
  // Role and status come from the database on every request, never from the token.
  const user = await queryOne('SELECT id, full_name, email, role, is_active, email_verified_at, token_version, last_active_at FROM users WHERE id = ?', [payload.sub]);
  if (!user || !user.is_active || user.token_version !== payload.v)
    throw new ApiError(401, 'Your session has expired. Please sign in again.', 'SESSION_EXPIRED');
  if (!user.last_active_at || Date.now() - user.last_active_at > 5 * 60_000)
    await query('UPDATE users SET last_active_at = NOW() WHERE id = ?', [user.id]);
  req.user = user;
  next();
}

export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) throw new ApiError(403, 'You do not have permission to do this', 'FORBIDDEN');
  next();
};
