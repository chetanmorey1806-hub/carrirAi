import { Router } from 'express';
import { body } from 'express-validator';
import * as c from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { loginLimiter, emailLimiter } from '../middleware/rateLimit.js';

const email = body('email').isString().trim().toLowerCase().isEmail().withMessage('Enter a valid email').isLength({ max: 190 });
// bcrypt ignores everything past 72 bytes, so longer passwords are rejected rather than silently truncated.
export const password = (field = 'password') => body(field).isString()
  .isLength({ min: 8 }).withMessage('Use at least 8 characters')
  .custom((v) => Buffer.byteLength(String(v)) <= 72).withMessage('Password is too long')
  .matches(/[A-Za-z]/).withMessage('Include a letter').matches(/\d/).withMessage('Include a number');
const token = body('token').isString().isLength({ min: 64, max: 64 }).withMessage('Invalid link');
const present = (f) => body(f).isString().notEmpty().withMessage('Required');

const r = Router();
r.post('/register', emailLimiter, validate(
  body('full_name').isString().trim().isLength({ min: 2, max: 120 }).withMessage('Enter your full name'), email, password(),
  body('role').isIn(['student', 'professional', 'job_seeker']).withMessage('Choose a valid role'),
), c.register);
r.post('/login', loginLimiter, validate(email, present('password')), c.login);
r.post('/admin/login', loginLimiter, validate(email, present('password')), c.adminLogin);
r.post('/logout', c.logout);
r.post('/forgot-password', emailLimiter, validate(email), c.forgotPassword);
r.post('/reset-password', loginLimiter, validate(token, password()), c.resetPassword);
r.post('/verify-email', loginLimiter, validate(token), c.verifyEmail);
r.post('/resend-verification', emailLimiter, validate(email), c.resendVerification);
r.get('/me', authenticate, c.me);
r.put('/password', authenticate, loginLimiter, validate(present('current_password'), password()), c.changePassword);
export default r;
