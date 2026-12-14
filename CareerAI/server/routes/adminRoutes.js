import { Router } from 'express';
import { body } from 'express-validator';
import * as a from '../controllers/adminController.js';
import { crud, RESOURCES } from '../controllers/adminCrud.js';
import { validate, idParam } from '../middleware/validate.js';

const r = Router(); // authenticate + authorize('admin') are applied where this router is mounted
r.get('/dashboard', a.dashboard);
r.get('/users', a.users);
r.get('/users/:id', idParam(), a.user);
r.put('/users/:id', idParam(), validate(
  body('full_name').isString().trim().isLength({ min: 2, max: 120 }).withMessage('Enter a name'),
  body('role').isIn(['student', 'professional', 'job_seeker', 'admin']), body('is_active').isBoolean().toBoolean(),
), a.updateUser);
r.delete('/users/:id', idParam(), a.deleteUser);
r.get('/roadmaps', a.roadmaps);
r.delete('/roadmaps/:id', idParam(), a.deleteRoadmap);
r.get('/ai-usage', a.aiUsage);
r.get('/notifications', a.announcements);
r.post('/notifications', validate(
  body('title').isString().trim().isLength({ min: 2, max: 190 }).withMessage('Enter a title'),
  body('message').isString().trim().isLength({ min: 2, max: 1000 }).withMessage('Enter a message (max 1000 characters)'),
  body('link').optional({ values: 'falsy' }).matches(/^\/app(\/[\w/-]*)?$/).withMessage('Use an in-app path such as /app/jobs'),
  body('role').optional({ values: 'falsy' }).isIn(['student', 'professional', 'job_seeker', 'admin']),
), a.announce);
r.get('/reports/:name', a.report);
r.get('/settings', a.settings);
r.put('/settings', validate(
  body('registration_enabled').optional().isBoolean().toBoolean(), body('ai_enabled').optional().isBoolean().toBoolean(),
  body('ai_daily_limit').optional().isInt({ min: 0, max: 10000 }).withMessage('0-10000').toInt(),
), a.updateSettings);

for (const key of Object.keys(RESOURCES)) {
  const c = crud(key);
  r.get(`/${key}`, c.list);
  r.get(`/${key}/export`, c.exportCsv);
  r.post(`/${key}`, c.create);
  r.put(`/${key}/:id`, idParam(), c.update);
  r.delete(`/${key}/:id`, idParam(), c.remove);
}
export default r;
