import PDFDocument from 'pdfkit';
import { query, queryOne, transaction } from '../config/db.js';
import { notFound } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { generateJson, userData } from '../services/ai/gemini.js';
import { roadmapSchema } from '../services/ai/schemas.js';
import { aiContext } from '../models/profileModel.js';
import { notify, logActivity } from '../services/events.js';

const SUMMARY = `SELECT r.id, r.title, r.target_role, r.level, r.hours_per_week, r.summary, r.duration_weeks, r.created_at, r.previous_roadmap_id,
  (SELECT COUNT(*) FROM roadmap_modules m WHERE m.roadmap_id = r.id) total,
  (SELECT COUNT(*) FROM roadmap_modules m JOIN roadmap_progress p ON p.module_id = m.id AND p.user_id = r.user_id WHERE m.roadmap_id = r.id) completed FROM learning_roadmaps r`;
const withPercent = (r) => ({ ...r, percent: r.total ? Math.round((r.completed / r.total) * 100) : 0 });
export const listRoadmaps = async (uid, limit = 100) => (await query(`${SUMMARY} WHERE r.user_id = ? ORDER BY r.id DESC LIMIT ?`, [uid, limit])).map(withPercent);

async function load(id, uid) {
  const r = await queryOne(`${SUMMARY} WHERE r.id = ? AND r.user_id = ?`, [id, uid]);
  if (!r) throw notFound('Roadmap');
  const modules = await query(`SELECT m.id, m.phase_number, m.phase_title, m.topic, m.content, m.estimated_hours, p.completed_at
    FROM roadmap_modules m LEFT JOIN roadmap_progress p ON p.module_id = m.id AND p.user_id = ? WHERE m.roadmap_id = ? ORDER BY m.position`, [uid, id]);
  const ids = [...new Set(modules.flatMap((m) => m.content.resource_ids ?? []))];
  const res = ids.length ? await query('SELECT id, title, provider, url FROM learning_resources WHERE is_approved AND id IN (?)', [ids]) : [];
  const byId = new Map(res.map((x) => [x.id, x]));
  const phases = [];
  for (const m of modules) {
    let p = phases.at(-1);
    if (p?.number !== m.phase_number) phases.push((p = { number: m.phase_number, title: m.phase_title, topics: [] }));
    p.topics.push({ id: m.id, title: m.topic, estimated_hours: m.estimated_hours, completed: Boolean(m.completed_at), ...m.content, resources: (m.content.resource_ids ?? []).map((i) => byId.get(i)).filter(Boolean) });
  }
  return { ...withPercent(r), phases, next_topic_id: modules.find((m) => !m.completed_at)?.id ?? null };
}

export async function generate(req, res) {
  const uid = req.user.id;
  const { target_role, level, hours_per_week, from_roadmap_id } = req.body;
  const previous = from_roadmap_id ? await load(from_roadmap_id, uid) : null;
  const resources = await query('SELECT r.id, r.title, r.provider, s.name skill FROM learning_resources r LEFT JOIN skills s ON s.id = r.skill_id WHERE r.is_approved LIMIT 300');
  const allowed = new Set(resources.map((r) => r.id));
  const plan = await generateJson({
    userId: uid, feature: 'roadmap', schema: roadmapSchema,
    system: 'Create a realistic, ordered learning roadmap. Skip what the person already knows well. duration_weeks must be consistent with total topic hours and their weekly hours. For resource_ids use ONLY ids from the approved list when clearly relevant, otherwise an empty array. Never write URLs.',
    prompt: `Request and background:\n${userData({ target_role, starting_level: level, hours_per_week, background: await aiContext(uid), already_completed_topics: previous?.phases.flatMap((p) => p.topics.filter((t) => t.completed).map((t) => t.title)) ?? [] })}\n\nApproved resources:\n${JSON.stringify(resources)}`,
  });
  const id = await transaction(async (c) => {
    const r = await query('INSERT INTO learning_roadmaps (user_id, title, target_role, level, hours_per_week, summary, duration_weeks, previous_roadmap_id) VALUES (?,?,?,?,?,?,?,?)',
      [uid, plan.title.slice(0, 190), target_role, level, hours_per_week, plan.summary, plan.duration_weeks, previous?.id ?? null], c);
    let pos = 0;
    const rows = plan.phases.flatMap((p, i) => [
      ...p.topics.map(({ title, estimated_hours, ...t }) => [r.insertId, i + 1, p.title.slice(0, 190), ++pos, title.slice(0, 190), JSON.stringify({ kind: 'topic', ...t, resource_ids: [...new Set(t.resource_ids)].filter((x) => allowed.has(x)) }), estimated_hours]),
      [r.insertId, i + 1, p.title.slice(0, 190), ++pos, 'Mini project', JSON.stringify({ kind: 'mini_project', theory: p.mini_project }), 6],
    ]);
    plan.major_projects.forEach((m, i) => rows.push([r.insertId, plan.phases.length + 1, 'Major projects', ++pos, `Major project ${i + 1}`, JSON.stringify({ kind: 'major_project', theory: m }), 20]));
    await query('INSERT INTO roadmap_modules (roadmap_id, phase_number, phase_title, position, topic, content, estimated_hours) VALUES ?', [rows], c);
    await notify(uid, 'roadmap', 'Your roadmap is ready', plan.title, `/app/roadmaps/${r.insertId}`, c);
    await logActivity(uid, 'roadmap', `Generated roadmap: ${plan.title}`, c);
    return r.insertId;
  });
  ok(res, await load(id, uid), 201);
}
export const list = async (req, res) => ok(res, await listRoadmaps(req.user.id));
export const show = async (req, res) => ok(res, await load(req.params.id, req.user.id));

export async function progress(req, res) {
  const { module_id, completed } = req.body;
  const m = await queryOne('SELECT m.id, m.topic FROM roadmap_modules m JOIN learning_roadmaps r ON r.id = m.roadmap_id WHERE m.id = ? AND r.id = ? AND r.user_id = ?', [module_id, req.params.id, req.user.id]);
  if (!m) throw notFound('Topic');
  if (completed) {
    const r = await query('INSERT IGNORE INTO roadmap_progress (module_id, user_id) VALUES (?,?)', [m.id, req.user.id]);
    if (r.affectedRows) await logActivity(req.user.id, 'learning', `Completed topic: ${m.topic}`);
  } else await query('DELETE FROM roadmap_progress WHERE module_id = ? AND user_id = ?', [m.id, req.user.id]);
  const r = withPercent(await queryOne(`${SUMMARY} WHERE r.id = ?`, [req.params.id]));
  ok(res, { completed: r.completed, total: r.total, percent: r.percent });
}
export async function remove(req, res) {
  const r = await query('DELETE FROM learning_roadmaps WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!r.affectedRows) throw notFound('Roadmap');
  ok(res, { id: req.params.id });
}

export async function pdf(req, res) {
  const r = await load(req.params.id, req.user.id);
  const doc = new PDFDocument({ margin: 50, size: 'A4', info: { Title: r.title } });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="roadmap-${r.id}.pdf"` });
  doc.pipe(res);
  // The built-in PDF fonts only cover Latin-1.
  const t = (s) => String(s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x09\x0a\x20-\xff]/g, '');
  const line = (label, text) => text && doc.font('Helvetica-Bold').fontSize(10).fillColor('#444').text(`${label}: `, { continued: true }).font('Helvetica').text(t(text));
  doc.font('Helvetica-Bold').fontSize(22).fillColor('#5b3df5').text(t(r.title));
  doc.moveDown(0.3).font('Helvetica').fontSize(10).fillColor('#555').text(`About ${r.duration_weeks} weeks at ${r.hours_per_week} hours per week | ${r.percent}% complete`);
  doc.moveDown(0.5).fillColor('#222').text(t(r.summary));
  for (const p of r.phases) {
    doc.moveDown().font('Helvetica-Bold').fontSize(15).fillColor('#2f5bea').text(t(`Phase ${p.number}: ${p.title}`));
    for (const k of p.topics) {
      doc.moveDown(0.5).font('Helvetica-Bold').fontSize(12).fillColor('#111').text(t(`${k.completed ? '[x]' : '[ ]'} ${k.title} (${k.estimated_hours}h)`));
      line('Covers', k.subtopics?.join(', '));
      line(k.kind === 'topic' ? 'Theory' : 'Brief', k.theory);
      line('Example', k.practical_example);
      line('Assignment', k.assignment);
      line('Interview questions', k.interview_questions?.join(' | '));
      for (const x of k.resources) doc.font('Helvetica').fillColor('#2f5bea').text(t(`${x.title} (${x.provider})`), { link: x.url, underline: true });
    }
  }
  doc.end();
}
