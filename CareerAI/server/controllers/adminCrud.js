import { query, queryOne, transaction } from '../config/db.js';
import { badRequest, notFound, ApiError } from '../utils/ApiError.js';
import { ok, paging, paged, like, toCsv } from '../utils/http.js';

const isUrl = (v) => { try { return ['http:', 'https:'].includes(new URL(v).protocol); } catch { return false; } };
/** Field rules. Table and column names always come from this file, never from the request. */
const str = (max, required = true) => ({ max, required });
const oneOf = (...values) => ({ values, required: true });
const bool = { bool: true };
const id = (required = true) => ({ int: [1, 4294967295], required });

export const RESOURCES = {
  careers: {
    table: 'career_categories', label: 'Career', search: ['title', 'description', 'industry'], filters: ['industry', 'interest_area', 'is_active'],
    fields: { title: str(120), description: str(5000), industry: str(80), interest_area: oneOf('Technology', 'Business', 'Finance', 'Healthcare', 'Design', 'Education', 'Engineering', 'Government Careers'), qualifications: str(3000, false), opportunities: str(3000, false), is_active: bool },
    extraSelect: ", (SELECT JSON_ARRAYAGG(JSON_OBJECT('skill_id', cs.skill_id, 'required_level', cs.required_level, 'importance', cs.importance)) FROM career_skills cs WHERE cs.career_id = t.id) skills",
    async afterSave(rowId, body, c) {
      if (body.skills === undefined) return;
      const n = (v) => Number.isInteger(v) && v >= 1 && v <= 3;
      if (!Array.isArray(body.skills) || body.skills.length > 40 || body.skills.some((s) => !Number.isInteger(s?.skill_id) || !n(s.required_level) || !n(s.importance))) throw badRequest('Skill requirements are not valid', { skills: 'Invalid' });
      await query('DELETE FROM career_skills WHERE career_id = ?', [rowId], c);
      if (body.skills.length) await query('INSERT INTO career_skills (career_id, skill_id, required_level, importance) VALUES ?', [body.skills.map((s) => [rowId, s.skill_id, s.required_level, s.importance])], c);
    },
  },
  skills: { table: 'skills', label: 'Skill', search: ['name', 'category'], filters: ['type', 'category', 'is_active'], fields: { name: str(100), type: oneOf('technical', 'soft'), category: str(60), is_active: bool } },
  assessments: {
    table: 'assessments', label: 'Assessment', search: ['title', 'description'], filters: ['type', 'is_active'],
    fields: { title: str(150), type: oneOf('aptitude', 'technical', 'interest', 'personality'), description: str(2000, false), duration_minutes: { int: [1, 240], required: true }, is_active: bool },
    extraSelect: ', (SELECT COUNT(*) FROM assessment_questions q WHERE q.assessment_id = t.id) question_count',
  },
  questions: {
    table: 'assessment_questions', label: 'Question', search: ['question_text', 'category'], filters: ['assessment_id', 'category', 'is_active'],
    fields: { assessment_id: id(), category: str(60), question_text: str(3000), options: { list: [2, 8], required: true }, correct_option: { int: [0, 7] }, explanation: str(3000, false), is_active: bool },
    extraSelect: ', (SELECT a.title FROM assessments a WHERE a.id = t.assessment_id) assessment',
    async check(row) {
      const a = await queryOne('SELECT type FROM assessments WHERE id = ?', [row.assessment_id]);
      if (!a) throw badRequest('Choose an assessment', { assessment_id: 'Required' });
      if (['interest', 'personality'].includes(a.type)) row.correct_option = null;
      else if (row.correct_option === null || row.correct_option >= JSON.parse(row.options).length) throw badRequest('Choose which option is correct', { correct_option: 'Choose a valid option' });
    },
  },
  resources: {
    table: 'learning_resources', label: 'Resource', search: ['title', 'provider', 'url'], filters: ['type', 'level', 'is_approved', 'skill_id'],
    fields: { title: str(190), provider: str(120), url: { url: true, max: 500, required: true }, type: oneOf('course', 'documentation', 'tutorial', 'practice', 'video', 'book'), level: oneOf('beginner', 'intermediate', 'advanced', 'all'), skill_id: id(false), is_free: bool, is_approved: bool },
    extraSelect: ', (SELECT s.name FROM skills s WHERE s.id = t.skill_id) skill',
  },
  jobs: {
    table: 'job_opportunities', label: 'Listing', search: ['title', 'company', 'location'], filters: ['type', 'status', 'experience_level', 'work_mode'],
    fields: {
      type: oneOf('job', 'internship'), title: str(190), company: str(190), company_about: str(3000, false), company_website: { url: true, max: 500 }, location: str(150), work_mode: oneOf('onsite', 'remote', 'hybrid'),
      experience_level: oneOf('fresher', 'junior', 'mid', 'senior'), salary_text: str(100, false), description: str(10000), skills: { list: [0, 30] }, apply_url: { url: true, max: 500, required: true }, deadline: { date: true }, status: oneOf('draft', 'published', 'closed'),
    },
    // Tell users with a matching skill the first time a listing is published.
    async afterSave(rowId, body, c, before) {
      if (body.status !== 'published' || (before && before.status !== 'draft') || !body.skills?.length) return;
      await query(`INSERT INTO notifications (user_id, type, title, message, link) SELECT DISTINCT us.user_id, 'job', 'New opportunity for your skills', ?, ? FROM user_skills us JOIN skills s ON s.id = us.skill_id JOIN users u ON u.id = us.user_id AND u.is_active WHERE s.name IN (?)`,
        [`${body.title} at ${body.company}`.slice(0, 1000), `/app/jobs/${rowId}`, body.skills], c);
    },
  },
};

function clean(fields, body) {
  const row = {}, errors = {};
  for (const [name, r] of Object.entries(fields)) {
    let v = body[name];
    if (r.bool) { row[name] = v === undefined ? 1 : Number(v === true || v === 1 || v === '1' || v === 'true'); continue; }
    if (typeof v === 'string') v = v.trim();
    if (v === undefined || v === null || v === '') { if (r.required) errors[name] = 'Required'; row[name] = r.list ? '[]' : null; continue; }
    if (r.list) {
      const a = Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : null;
      if (!a || a.length < r.list[0] || a.length > r.list[1] || a.some((x) => x.length > 500)) errors[name] = `Enter ${r.list[0]}-${r.list[1]} items`;
      row[name] = JSON.stringify(a ?? []);
    } else if (r.int) {
      const n = Number(v);
      if (!Number.isInteger(n) || n < r.int[0] || n > r.int[1]) errors[name] = `Enter a whole number${r.int[1] < 1e6 ? ` from ${r.int[0]} to ${r.int[1]}` : ''}`;
      row[name] = n;
    } else if (r.values) { if (!r.values.includes(v)) errors[name] = 'Choose a valid option'; row[name] = v; }
    else if (r.date) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) errors[name] = 'Enter a valid date'; row[name] = v; }
    else {
      if (typeof v !== 'string') errors[name] = 'Enter text';
      else if (v.length > r.max) errors[name] = `Maximum ${r.max} characters`;
      else if (r.url && !isUrl(v)) errors[name] = 'Enter a full http(s) link';
      row[name] = v;
    }
  }
  if (Object.keys(errors).length) throw badRequest('Please check the highlighted fields', errors);
  return row;
}

export function crud(key) {
  const R = RESOURCES[key];
  const select = `SELECT t.*${R.extraSelect ?? ''} FROM ${R.table} t`;
  const filter = (q) => {
    const where = ['1=1'], args = [];
    if (q.search) { where.push(`(${R.search.map((c) => `t.${c} LIKE ?`).join(' OR ')})`); args.push(...R.search.map(() => like(q.search))); }
    for (const f of R.filters) if (q[f] !== undefined && q[f] !== '') { where.push(`t.${f} = ?`); args.push(String(q[f])); }
    return [where.join(' AND '), args];
  };
  return {
    async list(req, res) {
      const p = paging(req);
      const [w, args] = filter(req.query);
      const { n } = await queryOne(`SELECT COUNT(*) n FROM ${R.table} t WHERE ${w}`, args);
      ok(res, paged(await query(`${select} WHERE ${w} ORDER BY t.id DESC LIMIT ? OFFSET ?`, [...args, p.limit, p.offset]), n, p));
    },
    async exportCsv(req, res) {
      const [w, args] = filter(req.query);
      res.attachment(`${key}.csv`).type('text/csv').send(`﻿${toCsv(await query(`${select} WHERE ${w} ORDER BY t.id`, args))}`);
    },
    async create(req, res) {
      const row = clean(R.fields, req.body);
      await R.check?.(row);
      const newId = await transaction(async (c) => {
        const r = await query(`INSERT INTO ${R.table} SET ?`, [row], c);
        await R.afterSave?.(r.insertId, req.body, c, null);
        return r.insertId;
      });
      ok(res, await queryOne(`${select} WHERE t.id = ?`, [newId]), 201);
    },
    async update(req, res) {
      const row = clean(R.fields, req.body);
      await R.check?.(row);
      await transaction(async (c) => {
        const before = await queryOne(`SELECT * FROM ${R.table} WHERE id = ? FOR UPDATE`, [req.params.id], c);
        if (!before) throw notFound(R.label);
        // Changing options under recorded answers would silently corrupt past results.
        if (key === 'questions' && JSON.stringify(before.options) !== row.options && (await queryOne('SELECT 1 x FROM assessment_answers WHERE question_id = ? LIMIT 1', [req.params.id], c)))
          throw new ApiError(409, 'This question has already been answered by users, so its options cannot change. Deactivate it and create a new one.', 'IN_USE');
        await query(`UPDATE ${R.table} SET ? WHERE id = ?`, [row, req.params.id], c);
        await R.afterSave?.(req.params.id, req.body, c, before);
      });
      ok(res, await queryOne(`${select} WHERE t.id = ?`, [req.params.id]));
    },
    async remove(req, res) {
      const r = await query(`DELETE FROM ${R.table} WHERE id = ?`, [req.params.id]);
      if (!r.affectedRows) throw notFound(R.label);
      ok(res, { id: req.params.id });
    },
  };
}
