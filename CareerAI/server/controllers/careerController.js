import { randomUUID } from 'node:crypto';
import { query, queryOne, transaction } from '../config/db.js';
import { ApiError, notFound } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { careersWithSkills, compareSkills, rankCareers, explain, resourcesForSkills } from '../services/career/matcher.js';
import { generateJson, userData, aiStatus } from '../services/ai/gemini.js';
import { careerSchema, skillGapSchema } from '../services/ai/schemas.js';
import { aiContext, getUserSkills, LEVELS } from '../models/profileModel.js';
import { notify, logActivity } from '../services/events.js';

/** Optional AI step: returns null plus a reason instead of failing, so the rules-based result is still delivered. */
async function enrich(userId, task) {
  if (!(await aiStatus(userId)).available) return { ai: null, notice: 'AI is not available right now, so this result uses the rules-based engine only.' };
  try {
    return { ai: await generateJson({ userId, ...task }) };
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    return { ai: null, notice: `${err.message} Showing the rules-based result.` };
  }
}

export async function categories(req, res) {
  const saved = new Set((await query('SELECT career_id FROM saved_careers WHERE user_id = ?', [req.user.id])).map((r) => r.career_id));
  ok(res, (await careersWithSkills()).map((c) => ({ ...c, saved: saved.has(c.id) })));
}

export async function category(req, res) {
  const [c] = await careersWithSkills('c.id = ? AND c.is_active', [req.params.id]);
  if (!c) throw notFound('Career');
  const cmp = compareSkills(c.skills, await getUserSkills(req.user.id));
  const saved = await queryOne('SELECT 1 x FROM saved_careers WHERE user_id = ? AND career_id = ?', [req.user.id, c.id]);
  ok(res, { ...c, saved: Boolean(saved), comparison: cmp, resources: await resourcesForSkills(c.skills.map((s) => s.skill_id)) });
}

export async function recommend(req, res) {
  const uid = req.user.id;
  const { enough, ranked } = await rankCareers(uid);
  if (!enough) throw new ApiError(422, 'Add some skills or interests to your profile, or take the interest assessment, so we have something to work with.', 'PROFILE_INCOMPLETE');

  const { ai, notice } = await enrich(uid, {
    feature: 'career_advisor', schema: careerSchema,
    system: 'A transparent rules engine has already chosen and scored the careers. For every career given, explain in 2-4 sentences why it fits this person, referring to specific evidence in their data and mentioning honest drawbacks. Do not change or mention different scores. Describe the industry qualitatively without invented figures. Return each career_id exactly as given.',
    prompt: `Person:\n${userData(await aiContext(uid))}\n\nCareers chosen by the engine:\n${JSON.stringify(ranked.map((r) => ({ career_id: r.career.id, title: r.career.title, score: r.score, strong: r.cmp.strong.map((s) => s.name), gaps: r.cmp.priority.map((s) => s.name) })))}`,
  });
  const extra = new Map((ai?.careers ?? []).map((c) => [c.career_id, c]));
  const batch = randomUUID();
  const names = (rows, type) => rows.filter((s) => s.type === type).map((s) => s.name);
  const items = await Promise.all(ranked.map(async (r, i) => {
    const x = extra.get(r.career.id);
    return {
      career: r.career, rank: i + 1, score: r.score, breakdown: r.breakdown, source: x ? 'ai' : 'rules',
      details: {
        evidence: r.evidence,
        explanation: x?.explanation ?? explain(r),
        industry_info: x?.industry_info ?? r.career.description,
        opportunities: x?.opportunities ?? (r.career.opportunities ?? '').split(',').map((s) => s.trim()).filter(Boolean),
        qualifications: r.career.qualifications,
        technical_skills: names(r.career.skills, 'technical'), soft_skills: names(r.career.skills, 'soft'),
        missing_skills: r.cmp.priority.map((s) => s.name),
        resources: await resourcesForSkills([...r.cmp.priority, ...r.cmp.rows].map((s) => s.skill_id), 4),
        suggested_projects: x?.suggested_projects ?? [],
        next_steps: x?.next_steps ?? [...r.cmp.priority.slice(0, 3).map((s) => `Build ${s.name} to ${LEVELS[s.required_level]} level.`), 'Generate a learning roadmap for this career.'],
      },
    };
  }));
  await transaction(async (c) => {
    await query('INSERT INTO career_recommendations (user_id, career_id, batch_id, rank_position, match_score, score_breakdown, details, source) VALUES ?',
      [items.map((i) => [uid, i.career.id, batch, i.rank, i.score, JSON.stringify(i.breakdown), JSON.stringify(i.details), i.source])], c);
    await notify(uid, 'recommendation', 'New career recommendations', `Your top match is ${items[0].career.title}.`, '/app/careers', c);
    await logActivity(uid, 'career', 'Generated career recommendations', c);
  });
  ok(res, { items: await latestRecommendations(uid), notice }, 201);
}

export const latestRecommendations = (uid) => query(`SELECT r.id, r.career_id, c.title, c.industry, r.rank_position, r.match_score, r.score_breakdown, r.details, r.source, r.created_at,
    EXISTS(SELECT 1 FROM saved_careers s WHERE s.user_id = r.user_id AND s.career_id = r.career_id) saved
  FROM career_recommendations r JOIN career_categories c ON c.id = r.career_id
  WHERE r.user_id = ? AND r.batch_id = (SELECT batch_id FROM career_recommendations WHERE user_id = ? ORDER BY id DESC LIMIT 1) ORDER BY r.rank_position`, [uid, uid]);
export const recommendations = async (req, res) => ok(res, { items: await latestRecommendations(req.user.id) });

export async function save(req, res) {
  if (!(await queryOne('SELECT id FROM career_categories WHERE id = ?', [req.params.id]))) throw notFound('Career');
  await query('INSERT IGNORE INTO saved_careers (user_id, career_id) VALUES (?,?)', [req.user.id, req.params.id]);
  ok(res, { saved: true });
}
export async function unsave(req, res) {
  await query('DELETE FROM saved_careers WHERE user_id = ? AND career_id = ?', [req.user.id, req.params.id]);
  ok(res, { saved: false });
}

export const skills = async (req, res) => ok(res, await query('SELECT id, name, type, category FROM skills WHERE is_active ORDER BY type DESC, category, name'));

export async function analyzeGap(req, res) {
  const uid = req.user.id;
  const [career] = await careersWithSkills('c.id = ? AND c.is_active', [req.body.career_id]);
  if (!career) throw notFound('Career');
  if (!career.skills.length) throw new ApiError(409, 'No skill requirements are defined for this career yet', 'NO_REQUIREMENTS');
  const mine = await getUserSkills(uid);
  const cmp = compareSkills(career.skills, mine);
  const { ai, notice } = await enrich(uid, {
    feature: 'skill_gap', schema: skillGapSchema,
    system: 'Write a short, specific skill development plan. Cover only the priority gaps listed; exercises must be concrete and doable alone.',
    prompt: `Target career: ${JSON.stringify(career.title)}\nPriority gaps: ${JSON.stringify(cmp.priority.map((s) => ({ skill: s.name, current: LEVELS[s.user_level] ?? 'none', needed: LEVELS[s.required_level] })))}\nPerson:\n${userData({ skills: mine.map((s) => ({ name: s.name, level: LEVELS[s.level] })) })}`,
  });
  const result = {
    ...cmp, career: { id: career.id, title: career.title },
    user_by_level: Object.fromEntries(Object.entries(LEVELS).map(([n, label]) => [label, mine.filter((s) => s.level === Number(n)).map((s) => s.name)])),
    resources: await resourcesForSkills(cmp.priority.map((s) => s.skill_id)), ai,
  };
  const r = await query('INSERT INTO skill_gap_analyses (user_id, career_id, readiness, result, source) VALUES (?,?,?,?,?)', [uid, career.id, cmp.readiness, JSON.stringify(result), ai ? 'ai' : 'rules']);
  await logActivity(uid, 'skill_gap', `Analysed skills for ${career.title}`);
  ok(res, { id: r.insertId, readiness: cmp.readiness, result, source: ai ? 'ai' : 'rules', created_at: new Date(), notice }, 201);
}
export const gapHistory = async (req, res) => ok(res, await query(`SELECT g.id, g.career_id, c.title career, g.readiness, g.result, g.source, g.created_at
  FROM skill_gap_analyses g JOIN career_categories c ON c.id = g.career_id WHERE g.user_id = ? ORDER BY g.id DESC LIMIT 20`, [req.user.id]));
