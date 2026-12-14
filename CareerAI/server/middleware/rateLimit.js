import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const make = (windowMs, limit, message, extra = {}) => rateLimit({
  windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message } }, ...extra,
});
export const apiLimiter = make(15 * 60_000, 1000, 'Too many requests. Please try again shortly.');
export const loginLimiter = make(15 * 60_000, env.authRateLimit, 'Too many failed attempts. Please wait 15 minutes.', { skipSuccessfulRequests: true });
export const emailLimiter = make(60 * 60_000, env.authRateLimit, 'Too many requests. Please try again in an hour.');
export const aiLimiter = make(60_000, env.aiRateLimit, 'You are sending AI requests too quickly. Please wait a moment.', { keyGenerator: (req) => `u${req.user.id}` });
