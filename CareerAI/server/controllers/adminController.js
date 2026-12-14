import { query, queryOne, transaction } from '../config/db.js';
import { ApiError, notFound } from '../utils/ApiError.js';
import { ok, paging, paged, like, toCsv } from '../utils/http.js';
import { purgeUser } from './profileController.js';
import { getSettings } from '../services/settings.js';
import { env } from '../config/env.js';

export async function dashboard(req, res) {
  const [totals, signups, aiDaily, features] = await Promise.all([
    queryOne(`SELECT (SELECT COUNT(*) FROM users) total_users, (SELECT COUNT(*) FROM users WHERE last_active_at >= NOW() - INTERVAL 30 DAY) active_users,
      (SELECT COUNT(*) FROM users WHERE role='student') students, (SELECT COUNT(*) FROM users WHERE role='job_seeker') job_seekers, (SELECT COUNT(*) FROM users WHERE role='professional') professionals,
      (SELECT COUNT(*) FROM assessment_results WHERE status='completed') assessments, (SELECT COUNT(*) FROM ai_usage_logs) ai_requests, (SELECT COUNT(*) FROM learning_roadmaps) roadmaps,
      (SELECT COUNT(*) FROM resumes WHERE score IS NOT NULL) resume_analyses, (SELECT COUNT(*) FROM interview_sessions) interviews`),
    query("SELECT DATE_FORMAT(created_at, '%Y-%m-%d') day, COUNT(*) count FROM users WHERE created_at >= UTC_DATE() - INTERVAL 29 DAY GROUP BY day ORDER BY day"),
    query("SELECT DATE_FORMAT(created_at, '%Y-%m-%d') day, COUNT(*) count FROM ai_usage_logs WHERE created_at >= UTC_DATE() - INTERVAL 29 DAY GROUP BY day ORDER BY day"),
    query('SELECT feature, COUNT(*) count FROM ai_usage_logs GROUP BY feature ORDER BY count DESC'),
  ]);
  ok(res, { totals, signups, ai_daily: aiDaily, features });
}

const USER_COLS = 'u.id, u.full_name, u.email, u.role, u.is_active, u.email_verified_at, u.last_active_at, u.created_at';
function userFilter(q) {
  const where = ['1=1'], args = [];
  if (q.search) { where.push('(u.full_name LIKE ? OR u.email LIKE ?)'); args.push(like(q.search), like(q.search)); }
  if (q.role) { where.push('u.role = ?'); args.push(String(q.role)); }
  if (q.is_active) { where.push('u.is_active = ?'); args.push(q.is_active === '1' ? 1 : 0); }
  return [where.join(' AND '), args];
}
export async function users(req, res) {
  const p = paging(req);
  const [w, args] = userFilter(req.query);
  const { n } = await queryOne(`SELECT COUNT(*) n FROM users u WHERE ${w}`, args);
  ok(res, paged(await query(`SELECT ${USER_COLS} FROM users u WHERE ${w} ORDER BY u.id DESC LIMIT ? OFFSET ?`, [...args, p.limit, p.offset]), n, p));
}
/** Overview only: private chats, resumes and interview answers are not exposed to admins. */
export async function user(req, res) {
  const u = await queryOne(`SELECT ${USER_COLS}, p.country, p.state, p.city, p.education_level, p.qualification, p.institution, p.graduation_year,
    (SELECT COUNT(*) FROM assessment_results WHERE user_id=u.id AND status='completed') assessments, (SELECT COUNT(*) FROM learning_roadmaps WHERE user_id=u.id) roadmaps,
    (SELECT COUNT(*) FROM resumes WHERE user_id=u.id) resumes, (SELECT COUNT(*) FROM interview_sessions WHERE user_id=u.id) interviews, (SELECT COUNT(*) FROM ai_usage_logs WHERE user_id=u.id) ai_requests
    FROM users u LEFT JOIN student_profiles p ON p.user_id = u.id WHERE u.id = ?`, [req.params.id]);
  if (!u) throw notFound('User');
  ok(res, u);
}
const guardSelf = (req) => { if (req.params.id === req.user.id) throw new ApiError(409, 'You cannot change or delete your own admin account here', 'SELF'); };
export async function updateUser(req, res) {
  guardSelf(req);
  const { full_name, role, is_active } = req.body;
  // Bumping token_version signs the user out so new permissions apply immediately.
  const r = await query('UPDATE users SET full_name = ?, role = ?, is_active = ?, token_version = token_version + 1 WHERE id = ?', [full_name, role, is_active ? 1 : 0, req.params.id]);
  if (!r.affectedRows) throw notFound('User');
  ok(res, await queryOne(`SELECT ${USER_COLS} FROM users u WHERE id = ?`, [req.params.id]));
}
export async function deleteUser(req, res) {
  guardSelf(req);
  if (!(await queryOne('SELECT id FROM users WHERE id = ?', [req.params.id]))) throw notFound('User');
  await purgeUser(req.params.id);
  ok(res, { id: req.params.id });
}

export async function roadmaps(req, res) {
  const p = paging(req);
  const s = like(req.query.search ?? '');
  const from = 'FROM learning_roadmaps r JOIN users u ON u.id = r.user_id WHERE (r.title LIKE ? OR r.target_role LIKE ? OR u.email LIKE ?)';
  const { n } = await queryOne(`SELECT COUNT(*) n ${from}`, [s, s, s]);
  ok(res, paged(await query(`SELECT r.id, r.title, r.target_role, r.level, r.duration_weeks, u.full_name user_name, u.email, r.created_at,
    (SELECT COUNT(*) FROM roadmap_modules m WHERE m.roadmap_id = r.id) total, (SELECT COUNT(*) FROM roadmap_modules m JOIN roadmap_progress x ON x.module_id = m.id WHERE m.roadmap_id = r.id) completed
    ${from} ORDER BY r.id DESC LIMIT ? OFFSET ?`, [s, s, s, p.limit, p.offset]), n, p));
}
export async function deleteRoadmap(req, res) {
  const r = await query('DELETE FROM learning_roadmaps WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) throw notFound('Roadmap');
  ok(res, { id: req.params.id });
}

export async function aiUsage(req, res) {
  const p = paging(req, 20);
  const [summary, byFeature, { n }, items] = await Promise.all([
    queryOne("SELECT COUNT(*) requests, COALESCE(SUM(prompt_tokens),0) prompt_tokens, COALESCE(SUM(output_tokens),0) output_tokens, COALESCE(ROUND(AVG(duration_ms)),0) avg_ms, COALESCE(SUM(status<>'success'),0) failures FROM ai_usage_logs WHERE created_at >= NOW() - INTERVAL 30 DAY"),
    query("SELECT feature, COUNT(*) requests, SUM(status<>'success') failures, SUM(prompt_tokens+output_tokens) tokens FROM ai_usage_logs WHERE created_at >= NOW() - INTERVAL 30 DAY GROUP BY feature ORDER BY requests DESC"),
    queryOne('SELECT COUNT(*) n FROM ai_usage_logs'),
    query('SELECT l.id, u.email, l.feature, l.model, l.prompt_tokens, l.output_tokens, l.duration_ms, l.status, l.error_message, l.created_at FROM ai_usage_logs l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.id DESC LIMIT ? OFFSET ?', [p.limit, p.offset]),
  ]);
  ok(res, { ...paged(items, n, p), summary, by_feature: byFeature });
}

export async function announce(req, res) {
  const { title, message, link, role } = req.body;
  const r = await query(`INSERT INTO notifications (user_id, type, title, message, link) SELECT id, 'announcement', ?, ?, ? FROM users WHERE is_active ${role ? 'AND role = ?' : ''}`, [title, message, link || null, ...(role ? [role] : [])]);
  ok(res, { recipients: r.affectedRows }, 201);
}
export const announcements = async (req, res) => ok(res, await query("SELECT MIN(id) id, title, message, link, created_at, COUNT(*) recipients, SUM(read_at IS NOT NULL) read_count FROM notifications WHERE type='announcement' GROUP BY title, message, link, created_at ORDER BY id DESC LIMIT 50"));

const REPORTS = {
  users: `SELECT ${USER_COLS} FROM users u ORDER BY u.id`,
  assessments: "SELECT r.id, u.email, a.title, r.score, r.correct_count, r.total_questions, r.completed_at FROM assessment_results r JOIN users u ON u.id=r.user_id JOIN assessments a ON a.id=r.assessment_id WHERE r.status='completed' ORDER BY r.id",
  recommendations: 'SELECT c.title career, COUNT(*) times_recommended, ROUND(AVG(r.match_score)) average_score FROM career_recommendations r JOIN career_categories c ON c.id=r.career_id GROUP BY c.id, c.title ORDER BY times_recommended DESC',
  ai_usage: 'SELECT DATE(created_at) day, feature, status, COUNT(*) requests, SUM(prompt_tokens) prompt_tokens, SUM(output_tokens) output_tokens FROM ai_usage_logs GROUP BY day, feature, status ORDER BY day DESC',
  skills: 'SELECT s.name skill, s.type, COUNT(*) users, ROUND(AVG(us.level),1) average_level FROM user_skills us JOIN skills s ON s.id=us.skill_id GROUP BY s.id, s.name, s.type ORDER BY users DESC',
};
export async function report(req, res) {
  const sql = Object.hasOwn(REPORTS, req.params.name) ? REPORTS[req.params.name] : null;
  if (!sql) throw notFound('Report');
  const rows = await query(sql);
  if (req.query.format !== 'csv') return ok(res, { total: rows.length, rows: rows.slice(0, 100) });
  res.attachment(`${req.params.name}.csv`).type('text/csv').send(`﻿${toCsv(rows)}`);
}

export const settings = async (req, res) => ok(res, { ...(await getSettings()), ai_configured: Boolean(env.gemini.apiKey), ai_model: env.gemini.model, email_configured: Boolean(env.smtp.host) });
export async function updateSettings(req, res) {
  await transaction(async (c) => {
    for (const k of ['registration_enabled', 'ai_enabled', 'ai_daily_limit'])
      if (req.body[k] !== undefined) await query('INSERT INTO app_settings (setting_key, setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)', [k, String(req.body[k])], c);
  });
  return settings(req, res);
}
