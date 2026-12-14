import { Router } from 'express';
import { body } from 'express-validator';
import * as c from '../controllers/profileController.js';
import { validate, idParam } from '../middleware/validate.js';
import { acceptFile } from '../middleware/upload.js';
import { loginLimiter } from '../middleware/rateLimit.js';

const opt = (f) => body(f).optional({ values: 'falsy' });
const text = (f, max) => opt(f).isString().trim().isLength({ max }).withMessage(`Maximum ${max} characters`);
const need = (f, max) => body(f).isString().trim().isLength({ min: 1, max }).withMessage('Required');
const year = (f) => opt(f).isInt({ min: 1950, max: 2050 }).withMessage('Enter a valid year').toInt();
const date = (f) => opt(f).isISO8601({ strict: true }).withMessage('Enter a valid date').isLength({ max: 10 }).withMessage('Enter a valid date');
const tags = (f) => body(f).optional().isArray({ max: 20 }).withMessage('Maximum 20 items');
const tag = (f) => body(`${f}.*`).isString().trim().isLength({ min: 1, max: 60 }).withMessage('Each item must be 1-60 characters');

const r = Router();
r.get('/', c.show);
r.put('/', validate(
  body('full_name').optional().isString().trim().isLength({ min: 2, max: 120 }).withMessage('Enter your full name'),
  opt('phone').matches(/^[+\d][\d\s()-]{6,18}$/).withMessage('Enter a valid phone number'),
  date('date_of_birth').custom((v) => new Date(v) < new Date()).withMessage('Must be in the past'),
  opt('gender').isIn(['female', 'male', 'non_binary', 'other', 'prefer_not_to_say']),
  opt('education_level').isIn(['school', 'high_school', 'diploma', 'bachelors', 'masters', 'doctorate', 'other']),
  text('country', 80), text('state', 80), text('city', 80), text('qualification', 150), text('institution', 190), year('graduation_year'),
  opt('experience_years').isFloat({ min: 0, max: 60 }).withMessage('0-60 years').toFloat(), text('current_job_role', 120),
  tags('interests'), tag('interests'), tags('hobbies'), tag('hobbies'), text('career_goals', 2000), text('preferred_industry', 80),
  text('preferred_location', 120), text('expected_salary', 60),
), c.update);
r.post('/skills', validate(
  body('skills').isArray({ max: 60 }).withMessage('Maximum 60 skills'),
  body('skills.*.skill_id').isInt({ min: 1 }), body('skills.*.level').isInt({ min: 1, max: 3 }),
), c.setSkills);

const edu = validate(need('institution', 190), need('degree', 150), text('field_of_study', 150), year('start_year'), year('end_year'), text('grade', 30),
  body('end_year').custom((v, { req }) => !v || !req.body.start_year || Number(v) >= Number(req.body.start_year)).withMessage('Must be after the start year'));
const exp = validate(need('company', 190), need('job_title', 150), date('start_date'), date('end_date'), text('description', 3000),
  body('end_date').custom((v, { req }) => !v || !req.body.start_date || v >= req.body.start_date).withMessage('Must be after the start date'));
for (const [path, ctl, rules] of [['/education', c.education, edu], ['/experience', c.experience, exp]]) {
  r.post(path, rules, ctl.create);
  r.put(`${path}/:id`, idParam(), rules, ctl.update);
  r.delete(`${path}/:id`, idParam(), ctl.remove);
}
r.get('/photo', c.photo);
r.post('/photo', acceptFile('photo', 3, ['.jpg', '.jpeg', '.png']), c.uploadPhoto);
r.delete('/', loginLimiter, validate(need('password', 200)), c.deleteAccount);
export default r;
