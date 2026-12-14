import { query, queryOne, transaction } from '../config/db.js';
import { notFound } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { generateJson, userData } from '../services/ai/gemini.js';
import { projectsSchema } from '../services/ai/schemas.js';
import { aiContext } from '../models/profileModel.js';
import { logActivity } from '../services/events.js';

const SELECT = `SELECT p.id, p.name, p.description, p.difficulty, p.category, p.details, p.created_at, s.status, s.progress FROM project_recommendations p LEFT JOIN saved_projects s ON s.project_id = p.id AND s.user_id = p.user_id WHERE p.user_id = ?`;
export async function generate(req, res) {
  const { goal, difficulty, category } = req.body;
  const uid = req.user.id;
  const existing = await query('SELECT name FROM project_recommendations WHERE user_id = ? ORDER BY id DESC LIMIT 20', [uid]);
  const { projects } = await generateJson({
    userId: uid, feature: 'projects', schema: projectsSchema,
    system: 'Recommend 4 distinct portfolio projects suited to the person and their goal. Steps must be practical. Use an empty database_structure for projects that do not need a database.',
    prompt: userData({ goal, difficulty: difficulty || 'a mix of levels', category: category || 'any', background: await aiContext(uid), already_suggested: existing.map((p) => p.name) }),
  });
  await transaction(async (c) => {
    await query('INSERT INTO project_recommendations (user_id, name, description, difficulty, category, details) VALUES ?',
      [projects.map(({ name, description, difficulty: d, category: k, ...details }) => [uid, name.slice(0, 190), description, d, k.slice(0, 80), JSON.stringify(details)])], c);
    await logActivity(uid, 'project', `Received ${projects.length} project ideas`, c);
  });
  ok(res, await query(`${SELECT} ORDER BY p.id DESC LIMIT 100`, [uid]), 201);
}
export const list = async (req, res) => ok(res, await query(`${SELECT} ORDER BY p.id DESC LIMIT 100`, [req.user.id]));

export async function track(req, res) {
  const p = await queryOne('SELECT id, name FROM project_recommendations WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!p) throw notFound('Project');
  if (req.body.status === null) await query('DELETE FROM saved_projects WHERE user_id = ? AND project_id = ?', [req.user.id, p.id]);
  else {
    const { status } = req.body;
    const progress = status === 'completed' ? 100 : status === 'saved' ? 0 : Math.min(req.body.progress ?? 0, 99);
    await query('INSERT INTO saved_projects (user_id, project_id, status, progress) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE status = VALUES(status), progress = VALUES(progress)', [req.user.id, p.id, status, progress]);
    if (status === 'completed') await logActivity(req.user.id, 'project', `Completed project: ${p.name}`);
  }
  ok(res, await queryOne(`${SELECT} AND p.id = ?`, [req.user.id, p.id]));
}
export async function remove(req, res) {
  const r = await query('DELETE FROM project_recommendations WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!r.affectedRows) throw notFound('Project');
  ok(res, { id: req.params.id });
}
