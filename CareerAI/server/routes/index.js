import { Router } from 'express';
import { body, query as q } from 'express-validator';
import authRoutes from './authRoutes.js';
import profileRoutes from './profileRoutes.js';
import adminRoutes from './adminRoutes.js';
import * as assessment from '../controllers/assessmentController.js';
import * as career from '../controllers/careerController.js';
import * as roadmap from '../controllers/roadmapController.js';
import * as resume from '../controllers/resumeController.js';
import * as interview from '../controllers/interviewController.js';
import * as chat from '../controllers/chatController.js';
import * as project from '../controllers/projectController.js';
import * as job from '../controllers/jobController.js';
import * as dash from '../controllers/dashboardController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate, idParam } from '../middleware/validate.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { acceptFile } from '../middleware/upload.js';

const id = (f) => body(f).isInt({ min: 1 }).withMessage('Required').toInt();
const optId = (f) => body(f).optional({ values: 'null' }).isInt({ min: 1 }).toInt();
const text = (f, min, max) => body(f).isString().trim().isLength({ min, max }).withMessage(min === 1 ? `Required (maximum ${max} characters)` : `Enter ${min}-${max} characters`);
const LEVELS = ['beginner', 'intermediate', 'advanced'];

const r = Router();
r.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok' } }));
r.use('/auth', authRoutes);
r.use(authenticate);
r.use('/admin', authorize('admin'), adminRoutes);
r.use('/profile', profileRoutes);
r.get('/dashboard', dash.dashboard);

r.get('/notifications', dash.notifications);
r.put('/notifications/read-all', dash.readAll);
r.put('/notifications/:id/read', idParam(), dash.readOne);
r.delete('/notifications/:id', idParam(), dash.removeNotification);

r.get('/assessments', assessment.list);
r.get('/assessments/results', assessment.results);
r.get('/assessments/results/:id', idParam(), assessment.result);
r.get('/assessments/:id', idParam(), assessment.show);
r.post('/assessments/:id/start', idParam(), assessment.start);
r.post('/assessments/:id/submit', idParam(), validate(id('attempt_id'), body('answers').isArray({ max: 500 }), body('answers.*.question_id').isInt({ min: 1 })), assessment.submit);

r.get('/career/categories', career.categories);
r.get('/career/categories/:id', idParam(), career.category);
r.post('/career/categories/:id/save', idParam(), career.save);
r.delete('/career/categories/:id/save', idParam(), career.unsave);
r.post('/career/recommend', aiLimiter, career.recommend);
r.get('/career/recommendations', career.recommendations);
r.get('/skills', career.skills);
r.post('/skills/analyze', aiLimiter, validate(id('career_id')), career.analyzeGap);
r.get('/skills/analyses', career.gapHistory);

r.post('/roadmaps/generate', aiLimiter, validate(text('target_role', 2, 120), body('level').isIn(LEVELS), body('hours_per_week').isInt({ min: 1, max: 60 }).withMessage('1-60 hours').toInt(), optId('from_roadmap_id')), roadmap.generate);
r.get('/roadmaps', roadmap.list);
r.get('/roadmaps/:id', idParam(), roadmap.show);
r.get('/roadmaps/:id/pdf', idParam(), roadmap.pdf);
r.put('/roadmaps/:id/progress', idParam(), validate(id('module_id'), body('completed').isBoolean({ strict: true })), roadmap.progress);
r.delete('/roadmaps/:id', idParam(), roadmap.remove);

r.post('/resumes/upload', acceptFile('resume', 5, ['.pdf', '.docx']), resume.upload);
r.post('/resumes/analyze', aiLimiter, validate(id('resume_id'), optId('target_career_id')), resume.analyze);
r.get('/resumes', resume.list);
r.get('/resumes/template', resume.template);
r.get('/resumes/:id/file', idParam(), resume.download);
r.delete('/resumes/:id', idParam(), resume.remove);

r.post('/interviews/start', aiLimiter, validate(text('career_role', 2, 120), body('experience_level').isIn(['fresher', 'junior', 'mid', 'senior']), body('interview_type').isIn(['technical', 'hr', 'behavioral', 'coding'])), interview.start);
r.post('/interviews/answer', aiLimiter, validate(id('question_id'), text('answer', 1, 6000)), interview.answer);
r.get('/interviews/history', interview.history);
r.get('/interviews/:id', idParam(), interview.show);
r.delete('/interviews/:id', idParam(), interview.remove);

r.post('/chat', aiLimiter, validate(text('message', 1, 4000), optId('session_id')), chat.send);
r.get('/chat/sessions', chat.sessions);
r.get('/chat/:sessionId', idParam('sessionId'), chat.show);
r.delete('/chat/:sessionId', idParam('sessionId'), chat.remove);

r.post('/projects/generate', aiLimiter, validate(text('goal', 2, 300), body('difficulty').optional({ values: 'falsy' }).isIn(LEVELS), body('category').optional({ values: 'falsy' }).isString().isLength({ max: 60 })), project.generate);
r.get('/projects', project.list);
r.put('/projects/:id', idParam(), validate(body('status').custom((v) => v === null || ['saved', 'in_progress', 'completed'].includes(v)), body('progress').optional().isInt({ min: 0, max: 100 }).toInt()), project.track);
r.delete('/projects/:id', idParam(), project.remove);

r.get('/jobs', validate(q(['type', 'search', 'location', 'experience', 'skills', 'work_mode']).optional().isString().isLength({ max: 200 })), job.list);
r.post('/jobs/save', validate(id('job_id'), body('saved').optional().isBoolean({ strict: true })), job.save);
r.get('/jobs/saved', job.saved);
r.get('/jobs/applications', job.applications);
r.get('/jobs/:id', idParam(), job.show);
r.put('/jobs/:id/application', idParam(), validate(body('status').custom((v) => v === null || ['applied', 'interviewing', 'offer', 'rejected', 'withdrawn'].includes(v)), body('notes').optional({ values: 'falsy' }).isString().isLength({ max: 1000 })), job.trackApplication);
export default r;
