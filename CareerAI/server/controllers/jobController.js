import { query, queryOne } from '../config/db.js';
import { notFound } from '../utils/ApiError.js';
import { ok, paging, paged, like } from '../utils/http.js';
import { logActivity } from '../services/events.js';

const COLS = `j.id, j.type, j.title, j.company, j.location, j.work_mode, j.experience_level, j.salary_text, j.skills, j.deadline, j.created_at,
  EXISTS(SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = ?) saved, (SELECT a.status FROM job_applications a WHERE a.job_id = j.id AND a.user_id = ?) application_status`;
const OPEN = "j.status = 'published' AND (j.deadline IS NULL OR j.deadline >= UTC_DATE())";

export async function list(req, res) {
  const p = paging(req, 12);
  const where = [OPEN], args = [];
  const { type, search, location, experience, skills, work_mode } = req.query;
  if (type) { where.push('j.type = ?'); args.push(type); }
  if (experience) { where.push('j.experience_level = ?'); args.push(experience); }
  if (work_mode) { where.push('j.work_mode = ?'); args.push(work_mode); }
  if (location) { where.push('j.location LIKE ?'); args.push(like(location)); }
  if (search) { where.push('(j.title LIKE ? OR j.company LIKE ? OR j.description LIKE ?)'); args.push(...Array(3).fill(like(search))); }
  const wanted = skills ? String(skills).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 10) : [];
  if (wanted.length) { where.push(`(${wanted.map(() => 'JSON_CONTAINS(LOWER(j.skills), JSON_QUOTE(?))').join(' OR ')})`); args.push(...wanted); }
  const w = where.join(' AND ');
  const [{ n }] = await query(`SELECT COUNT(*) n FROM job_opportunities j WHERE ${w}`, args);
  ok(res, paged(await query(`SELECT ${COLS} FROM job_opportunities j WHERE ${w} ORDER BY j.id DESC LIMIT ? OFFSET ?`, [req.user.id, req.user.id, ...args, p.limit, p.offset]), n, p));
}

/** Open listings ranked by how many of their skills the user has. */
export async function recommendedJobs(uid, limit = 5) {
  const mine = new Set((await query('SELECT s.name FROM user_skills us JOIN skills s ON s.id = us.skill_id WHERE us.user_id = ?', [uid])).map((s) => s.name.toLowerCase()));
  if (!mine.size) return [];
  const jobs = await query(`SELECT ${COLS} FROM job_opportunities j WHERE ${OPEN} ORDER BY j.id DESC LIMIT 300`, [uid, uid]);
  return jobs.map((j) => ({ ...j, matched_skills: (j.skills ?? []).filter((s) => mine.has(s.toLowerCase())) }))
    .filter((j) => j.matched_skills.length).sort((a, b) => b.matched_skills.length / b.skills.length - a.matched_skills.length / a.skills.length).slice(0, limit);
}

export async function show(req, res) {
  // Closed listings stay visible to people who saved or tracked them.
  const j = await queryOne(`SELECT ${COLS}, j.company_about, j.company_website, j.description, j.apply_url, (${OPEN}) is_open,
    (SELECT a.notes FROM job_applications a WHERE a.job_id = j.id AND a.user_id = ?) application_notes
    FROM job_opportunities j WHERE j.id = ? AND j.status <> 'draft' HAVING is_open OR saved OR application_status IS NOT NULL`, [req.user.id, req.user.id, req.user.id, req.params.id]);
  if (!j) throw notFound('Job');
  ok(res, j);
}
const assertJob = async (id) => (await queryOne("SELECT id, title FROM job_opportunities WHERE id = ? AND status <> 'draft'", [id])) ?? Promise.reject(notFound('Job'));
export async function save(req, res) {
  const { job_id, saved = true } = req.body;
  await assertJob(job_id);
  await query(saved ? 'INSERT IGNORE INTO saved_jobs (user_id, job_id) VALUES (?,?)' : 'DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?', [req.user.id, job_id]);
  ok(res, { job_id, saved });
}
export const saved = async (req, res) => ok(res, await query(`SELECT ${COLS}, (${OPEN}) is_open FROM job_opportunities j JOIN saved_jobs sj ON sj.job_id = j.id AND sj.user_id = ? WHERE j.status <> 'draft' ORDER BY sj.created_at DESC`, [req.user.id, req.user.id, req.user.id]));
export const applications = async (req, res) => ok(res, await query(`SELECT j.id job_id, j.title, j.company, j.location, j.type, a.status, a.notes, a.created_at, a.updated_at FROM job_applications a JOIN job_opportunities j ON j.id = a.job_id WHERE a.user_id = ? ORDER BY a.updated_at DESC`, [req.user.id]));
export async function trackApplication(req, res) {
  const j = await assertJob(req.params.id);
  const { status, notes } = req.body;
  if (status === null) await query('DELETE FROM job_applications WHERE user_id = ? AND job_id = ?', [req.user.id, j.id]);
  else {
    await query('INSERT INTO job_applications (user_id, job_id, status, notes) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE status = VALUES(status), notes = VALUES(notes)', [req.user.id, j.id, status, notes || null]);
    await logActivity(req.user.id, 'job', `Tracked application: ${j.title} (${status})`);
  }
  ok(res, { job_id: j.id, status });
}
