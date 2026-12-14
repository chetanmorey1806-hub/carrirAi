import { query, queryOne } from '../config/db.js';
import { ok, paging, paged } from '../utils/http.js';
import { notFound } from '../utils/ApiError.js';
import { getProfile, latestResults } from '../models/profileModel.js';
import { latestRecommendations } from './careerController.js';
import { listRoadmaps } from './roadmapController.js';
import { recommendedJobs } from './jobController.js';
import { aiStatus } from '../services/ai/gemini.js';

// General study advice, rotated by date.
const TIPS = ['Test yourself instead of re-reading. Recall strengthens memory.', 'Study in focused blocks of 25-45 minutes, then take a real break.', 'Explain today\'s topic aloud in simple words. Gaps become obvious.',
  'Build something small with each new concept you learn.', 'Review yesterday\'s notes for five minutes before starting today.', 'Write down one question you could not answer, and find the answer.', 'Finish one small project before starting the next.',
  'Read the official documentation first, then a tutorial.', 'Practise one interview question out loud each day.', 'Mix related topics in a session instead of repeating one type of problem.', 'Keep a log of problems you solved. It becomes interview material.', 'Sleep well. It is when learning settles.'];

export async function dashboard(req, res) {
  const uid = req.user.id;
  const [profile, latest, careers, roadmaps, resume, interviews, savedCareers, jobs, activity, gap, unread, ai, learning] = await Promise.all([
    getProfile(uid), latestResults(uid), latestRecommendations(uid), listRoadmaps(uid, 3),
    queryOne('SELECT id, score, original_name, analyzed_at FROM resumes WHERE user_id = ? AND score IS NOT NULL ORDER BY analyzed_at DESC LIMIT 1', [uid]),
    query("SELECT id, career_role, overall_score, completed_at FROM interview_sessions WHERE user_id = ? AND status = 'completed' ORDER BY id DESC LIMIT 10", [uid]),
    query('SELECT c.id, c.title, c.industry FROM saved_careers s JOIN career_categories c ON c.id = s.career_id WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 5', [uid]),
    recommendedJobs(uid), query('SELECT id, action, description, created_at FROM user_activity_logs WHERE user_id = ? ORDER BY id DESC LIMIT 8', [uid]),
    queryOne('SELECT g.readiness, g.career_id, c.title career, g.result, g.created_at FROM skill_gap_analyses g JOIN career_categories c ON c.id = g.career_id WHERE g.user_id = ? ORDER BY g.id DESC LIMIT 1', [uid]),
    queryOne('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read_at IS NULL', [uid]), aiStatus(uid),
    query("SELECT DATE_FORMAT(completed_at, '%Y-%m-%d') day, COUNT(*) topics FROM roadmap_progress WHERE user_id = ? AND completed_at >= UTC_DATE() - INTERVAL 13 DAY GROUP BY day", [uid]),
  ]);
  ok(res, {
    profile: { full_name: profile.full_name, completion: profile.completion, skills: profile.skills },
    assessments: Object.values(latest), careers: careers.map(({ details, ...c }) => ({ ...c, missing_skills: details.missing_skills })),
    roadmaps, resume, interviews: interviews.reverse(), saved_careers: savedCareers, jobs, activity,
    skill_gap: gap && { readiness: gap.readiness, career: gap.career, career_id: gap.career_id, rows: gap.result.rows }, unread: unread.n, ai, learning,
    tip: TIPS[Math.floor(Date.now() / 86_400_000) % TIPS.length],
  });
}

export async function notifications(req, res) {
  const p = paging(req, 20);
  const { total, unread } = await queryOne('SELECT COUNT(*) total, COALESCE(SUM(read_at IS NULL), 0) unread FROM notifications WHERE user_id = ?', [req.user.id]);
  ok(res, { ...paged(await query('SELECT id, type, title, message, link, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ? OFFSET ?', [req.user.id, p.limit, p.offset]), total, p), unread });
}
export async function readAll(req, res) {
  await query('UPDATE notifications SET read_at = NOW() WHERE user_id = ? AND read_at IS NULL', [req.user.id]);
  ok(res, { unread: 0 });
}
export async function readOne(req, res) {
  await query('UPDATE notifications SET read_at = COALESCE(read_at, NOW()) WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  ok(res, { id: req.params.id });
}
export async function removeNotification(req, res) {
  const r = await query('DELETE FROM notifications WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!r.affectedRows) throw notFound('Notification');
  ok(res, { id: req.params.id });
}
