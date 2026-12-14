import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SERVER_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
dotenv.config({ path: path.join(SERVER_ROOT, '.env'), quiet: true });

const e = process.env;
const bool = (v) => v === 'true';

export const env = {
  isProd: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  port: Number(e.PORT) || 5000,
  db: {
    host: e.DB_HOST || '127.0.0.1',
    port: Number(e.DB_PORT) || 3306,
    user: e.DB_USER,
    password: e.DB_PASSWORD,
    database: e.DB_NAME || 'careerai_db',
    // Safe on this machine only; a remote MySQL must use TLS (DB_SSL=true).
    allowPublicKeyRetrieval: ['127.0.0.1', 'localhost', '::1'].includes(e.DB_HOST || '127.0.0.1'),
    ssl: bool(e.DB_SSL) ? { rejectUnauthorized: true } : undefined,
  },
  jwtSecret: e.JWT_SECRET || '',
  jwtHours: Number(e.JWT_EXPIRES_HOURS) || 24,
  requireVerification: bool(e.REQUIRE_EMAIL_VERIFICATION),
  clientUrl: (e.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  corsOrigins: (e.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  cookieSameSite: e.COOKIE_SAMESITE || 'lax',
  trustProxy: Number(e.TRUST_PROXY) || 0,
  authRateLimit: Number(e.AUTH_RATE_LIMIT) || 10,
  aiRateLimit: Number(e.AI_RATE_LIMIT) || 15, // per user per minute
  gemini: {
    apiKey: e.GEMINI_API_KEY || '',
    model: e.GEMINI_MODEL || 'gemini-3.8-flash',
    baseUrl: e.GEMINI_BASE_URL || undefined, // only used by the automated tests
  },
  smtp: { host: e.SMTP_HOST, port: Number(e.SMTP_PORT) || 587, user: e.SMTP_USER, password: e.SMTP_PASSWORD, from: e.MAIL_FROM },
};

export function assertEnv() {
  const problems = [];
  if (env.jwtSecret.length < 32) problems.push('JWT_SECRET must be at least 32 characters');
  if (!env.db.user) problems.push('DB_USER is required');
  if (env.isProd && !env.smtp.host) problems.push('SMTP_HOST is required in production (password reset emails)');
  if (problems.length) throw new Error(`Invalid configuration:\n - ${problems.join('\n - ')}\nCopy .env.example to .env and fill it in.`);
}
