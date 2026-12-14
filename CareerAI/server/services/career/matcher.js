import { query } from '../../config/db.js';
import { getProfile, latestResults } from '../../models/profileModel.js';

/**
 * Transparent matching. Each factor scores 0-100; factors we have no data for are left out and the remaining
 * weights are rescaled. The total is then reduced when evidence is thin (by up to 40% of the score), so one matching
 * interest can never look like a perfect match. The result is indicative, not a probability. Personality answers are never scored.
 */
export const WEIGHTS = { skills: 45, interests: 25, education: 10, assessments: 10, preferences: 10 };

const FIELD_WORDS = {
  Technology: /comput|software|information|\bi\.?t\b|\bbca\b|\bmca\b|data|electronic|math|statist|cyber/i,
  Design: /design|art|architect|media|visual/i,
  Business: /business|bba|mba|commerce|manage|market|econom/i,
  Finance: /financ|commerce|account|econom|b\.?com|mba|\bca\b/i,
  Engineering: /engineer|b\.?tech|b\.?e\b|mechanic|civil|electric|diploma/i,
  Healthcare: /nurs|medic|pharm|health|biolog|mbbs|physio/i,
  Education: /educat|teach|b\.?ed/i,
  'Government Careers': /./,
};
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

/** Adds required skills to each career. */
export async function careersWithSkills(where = 'c.is_active', params = []) {
  const careers = await query(`SELECT c.id, c.title, c.description, c.industry, c.interest_area, c.qualifications, c.opportunities, c.is_active FROM career_categories c WHERE ${where} ORDER BY c.title`, params);
  if (!careers.length) return [];
  const skills = await query('SELECT cs.career_id, cs.required_level, cs.importance, s.id skill_id, s.name, s.type FROM career_skills cs JOIN skills s ON s.id = cs.skill_id WHERE cs.career_id IN (?) ORDER BY cs.importance DESC, s.name', [careers.map((c) => c.id)]);
  const by = new Map(careers.map((c) => [c.id, { ...c, skills: [] }]));
  for (const { career_id, ...s } of skills) by.get(career_id).skills.push(s);
  return [...by.values()];
}

/** Splits a career's required skills into strong / developing / missing, and computes readiness. */
export function compareSkills(required, userSkills) {
  const have = new Map(userSkills.map((s) => [s.id, s.level]));
  let got = 0, max = 0;
  const rows = required.map((r) => {
    const level = have.get(r.skill_id) ?? 0;
    got += Math.min(level / r.required_level, 1) * r.importance;
    max += r.importance;
    return { ...r, user_level: level, gap: Math.max(0, r.required_level - level), status: level === 0 ? 'missing' : level >= r.required_level ? 'strong' : 'developing' };
  });
  return {
    readiness: max ? clamp((got / max) * 100) : 0, rows,
    strong: rows.filter((r) => r.status === 'strong'), developing: rows.filter((r) => r.status === 'developing'), missing: rows.filter((r) => r.status === 'missing'),
    priority: rows.filter((r) => r.gap > 0).sort((a, b) => b.gap * b.importance - a.gap * a.importance || b.importance - a.importance).slice(0, 6),
  };
}

export async function rankCareers(userId, top = 5) {
  const [profile, results, careers] = await Promise.all([getProfile(userId), latestResults(userId), careersWithSkills()]);
  const has = (a, b) => a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase());
  const eduText = [profile.qualification, ...profile.education.flatMap((e) => [e.degree, e.field_of_study])].filter(Boolean).join(' ');
  const goals = (profile.career_goals ?? '').toLowerCase();
  const enough = profile.skills.length > 0 || profile.interests.length > 0 || Boolean(results.interest);

  const ranked = careers.map((c) => {
    const cmp = compareSkills(c.skills, profile.skills);
    const f = {};
    if (profile.skills.length && c.skills.length) f.skills = cmp.readiness;
    const area = results.interest?.category_scores?.[c.interest_area];
    const stated = profile.interests.some((i) => has(i, c.interest_area) || has(i, c.industry) || has(i, c.title));
    if (area !== undefined) f.interests = clamp(stated ? Math.max(area, (area + 100) / 2) : area);
    else if (profile.interests.length) f.interests = stated ? 100 : 20;
    if (eduText) f.education = (FIELD_WORDS[c.interest_area] ?? new RegExp(c.industry.replace(/[^a-z ]/gi, ''), 'i')).test(eduText) ? 100 : 40;
    const tests = [results.aptitude?.score, c.interest_area === 'Technology' ? results.technical?.score : undefined].filter((v) => v !== undefined && v !== null);
    if (tests.length) f.assessments = clamp(tests.reduce((a, b) => a + b, 0) / tests.length);
    if (profile.preferred_industry || goals) f.preferences = goals.includes(c.title.toLowerCase()) || (profile.preferred_industry && (has(profile.preferred_industry, c.industry) || has(profile.preferred_industry, c.interest_area))) ? 100 : 20;

    const total = Object.keys(f).reduce((s, k) => s + WEIGHTS[k], 0);
    const breakdown = Object.entries(f).map(([factor, score]) => ({ factor, score, weight: Math.round((WEIGHTS[factor] / total) * 100) }));
    return { career: c, cmp, breakdown, evidence: total, score: total ? clamp(Object.entries(f).reduce((s, [k, v]) => s + v * WEIGHTS[k], 0) / total * (0.6 + 0.4 * total / 100)) : 0 };
  }).sort((a, b) => b.score - a.score || b.cmp.readiness - a.cmp.readiness || a.career.title.localeCompare(b.career.title));
  return { enough, ranked: ranked.slice(0, top) };
}

export function explain({ career, cmp, breakdown }) {
  const parts = [];
  const b = Object.fromEntries(breakdown.map((x) => [x.factor, x.score]));
  if (cmp.strong.length) parts.push(`You already meet the level needed for ${cmp.strong.slice(0, 4).map((s) => s.name).join(', ')}.`);
  if (b.interests >= 60) parts.push(`It fits your interest in ${career.interest_area}.`);
  if (b.education === 100) parts.push('Your education is relevant to this field.');
  if (b.preferences === 100) parts.push('It matches your stated goals or preferred industry.');
  if (!parts.length) parts.push('It ranked among your closest matches, although the link to your current profile is modest.');
  if (cmp.priority.length) parts.push(`The biggest areas to develop are ${cmp.priority.slice(0, 3).map((s) => s.name).join(', ')}.`);
  return parts.join(' ');
}

export const resourcesForSkills = (skillIds, limit = 8) => skillIds.length
  ? query('SELECT r.id, r.title, r.provider, r.url, r.type, r.level, r.is_free, s.name skill FROM learning_resources r JOIN skills s ON s.id = r.skill_id WHERE r.is_approved AND r.skill_id IN (?) ORDER BY FIELD(r.skill_id, ?) LIMIT ?', [skillIds, skillIds, limit])
  : [];
