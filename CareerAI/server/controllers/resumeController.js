import fs from 'node:fs';
import { Document, Packer, Paragraph, HeadingLevel, TextRun, AlignmentType } from 'docx';
import { query, queryOne } from '../config/db.js';
import { ApiError, notFound } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { storeFile, removeFile, filePath } from '../middleware/upload.js';
import { extractText, detectSkills, checklist } from '../services/career/resumeParser.js';
import { compareSkills, careersWithSkills } from '../services/career/matcher.js';
import { generateJson, userData, aiStatus } from '../services/ai/gemini.js';
import { resumeSchema } from '../services/ai/schemas.js';
import { getProfile } from '../models/profileModel.js';
import { logActivity } from '../services/events.js';

const COLS = 'id, original_name, mime_type, file_size, score, analysis, analysis_source, analyzed_at, created_at';
const own = async (id, uid, cols = COLS) => (await queryOne(`SELECT ${cols} FROM resumes WHERE id = ? AND user_id = ?`, [id, uid])) ?? Promise.reject(notFound('Resume'));

export async function upload(req, res) {
  if ((await queryOne('SELECT COUNT(*) n FROM resumes WHERE user_id = ?', [req.user.id])).n >= 20) throw new ApiError(409, 'You can keep up to 20 resumes. Delete an old one first.', 'LIMIT');
  const text = await extractText(req.file.buffer, req.file.ext); // parse before storing, so unreadable files are never kept
  const name = await storeFile('resumes', req.file);
  const r = await query('INSERT INTO resumes (user_id, original_name, stored_name, mime_type, file_size, extracted_text) VALUES (?,?,?,?,?,?)', [req.user.id, req.file.originalname, name, req.file.mimetype, req.file.size, text]);
  await logActivity(req.user.id, 'resume', 'Uploaded a resume');
  ok(res, await own(r.insertId, req.user.id), 201);
}

/** Removes contact details before any text leaves our server. */
const redact = (t) => t.replace(/\S+@\S+\.\S+/g, '[email]').replace(/\+?\d[\d\s()-]{8,}\d/g, '[phone]');

export async function analyze(req, res) {
  const uid = req.user.id;
  const { extracted_text: text } = await own(req.body.resume_id, uid, 'extracted_text');
  const dictionary = await query('SELECT id, name FROM skills WHERE is_active');
  const found = detectSkills(text, dictionary.map((s) => s.name));
  const foundSet = new Set(found);
  const ats = checklist(text, found);
  const userSkills = dictionary.filter((s) => foundSet.has(s.name)).map((s) => ({ id: s.id, level: 2 }));
  const careers = (await careersWithSkills()).map((c) => ({ c, cmp: compareSkills(c.skills, userSkills) })).filter((x) => x.cmp.readiness > 0).sort((a, b) => b.cmp.readiness - a.cmp.readiness);
  const target = req.body.target_career_id ? (await careersWithSkills('c.id = ?', [req.body.target_career_id]))[0] : careers[0]?.c;

  let ai = null, notice;
  if ((await aiStatus(uid)).available) {
    try {
      ai = await generateJson({
        userId: uid, feature: 'resume', schema: resumeSchema,
        system: 'Review the resume honestly and constructively. Only describe what is actually in it. Suggestions must never encourage invented experience. Do not claim that any score guarantees selection.',
        prompt: `Target role: ${JSON.stringify(target?.title ?? 'not specified')}\nResume text:\n${userData(redact(text).slice(0, 20_000))}`,
      });
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      notice = `${err.message} Showing the checklist result.`;
    }
  } else notice = 'AI is not available right now, so this result uses the checklist only.';

  const analysis = {
    checklist: ats.items, word_count: ats.word_count, detected_skills: [...new Map([...found, ...(ai?.detected_skills ?? [])].map((s) => [s.toLowerCase(), s])).values()],
    target: target?.title ?? null,
    missing_skills: target ? compareSkills(target.skills, userSkills).missing.map((s) => s.name) : [],
    job_roles: ai?.job_roles ?? careers.slice(0, 3).map(({ c, cmp }) => ({ role: c.title, reason: `Your resume mentions ${[...cmp.strong, ...cmp.developing].slice(0, 4).map((s) => s.name).join(', ')}.` })),
    ai: ai && { summary: ai.summary, experience_analysis: ai.experience_analysis, education_analysis: ai.education_analysis, strengths: ai.strengths, improvements: ai.improvements, missing_skills: ai.missing_skills },
  };
  await query('UPDATE resumes SET score=?, analysis=?, analysis_source=?, analyzed_at=NOW() WHERE id=? AND user_id=?', [ats.score, JSON.stringify(analysis), ai ? 'ai' : 'rules', req.body.resume_id, uid]);
  await logActivity(uid, 'resume', `Analysed a resume (checklist score ${ats.score})`);
  ok(res, { ...(await own(req.body.resume_id, uid)), notice });
}

export const list = async (req, res) => ok(res, await query(`SELECT ${COLS} FROM resumes WHERE user_id = ? ORDER BY id DESC`, [req.user.id]));
export async function download(req, res) {
  const r = await own(req.params.id, req.user.id, 'original_name, stored_name, mime_type');
  const path = filePath('resumes', r.stored_name);
  if (!fs.existsSync(path)) throw notFound('File');
  res.attachment(r.original_name).type(r.mime_type);
  fs.createReadStream(path).pipe(res);
}
export async function remove(req, res) {
  const r = await own(req.params.id, req.user.id, 'stored_name');
  await query('DELETE FROM resumes WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
  await removeFile('resumes', r.stored_name);
  ok(res, { id: req.params.id });
}

/** A clean single-column DOCX filled from the user's own profile; gaps become [prompts], never invented content. */
export async function template(req, res) {
  const p = await getProfile(req.user.id);
  const h = (t) => new Paragraph({ text: t, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 80 } });
  const para = (t, o = {}) => new Paragraph({ children: [new TextRun({ text: t, ...o })] });
  const bullet = (t) => new Paragraph({ text: t, bullet: { level: 0 } });
  const names = (type) => p.skills.filter((s) => s.type === type).map((s) => s.name).join(', ');
  const doc = new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [{ children: [
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: p.full_name, bold: true, size: 36 })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, text: [p.email, p.phone ?? '[Phone]', [p.city, p.country].filter(Boolean).join(', ') || '[City, Country]', '[LinkedIn or portfolio link]'].join('  |  ') }),
      h('Summary'), para('[2-3 lines: who you are, your strongest skills, and the role you want]'),
      h('Skills'), para(`Technical: ${names('technical') || '[List your tools and technologies]'}`), para(`Professional: ${names('soft') || '[List 3-5 strengths]'}`),
      h('Experience'), ...(p.experience.length ? p.experience.flatMap((e) => [para(`${e.job_title}, ${e.company}`, { bold: true }), para(`${e.start_date?.slice(0, 7) ?? '[Start]'} to ${e.end_date?.slice(0, 7) ?? 'Present'}`, { italics: true }), ...(e.description ? e.description.split('\n').filter(Boolean).map(bullet) : [bullet('[Action verb + what you did + measurable result]')])]) : [para('[Job title, Organisation]', { bold: true }), bullet('[Action verb + what you did + measurable result]')]),
      h('Projects'), para('[Project name]', { bold: true }), bullet('[What it does, the tools you used, and a link]'),
      h('Education'), ...(p.education.length ? p.education.map((e) => para(`${e.degree}${e.field_of_study ? `, ${e.field_of_study}` : ''} - ${e.institution}${e.end_year ? ` (${e.end_year})` : ''}`)) : [para([p.qualification ?? '[Qualification]', p.institution ?? '[Institution]', p.graduation_year ?? '[Year]'].join(', '))]),
    ] }],
  });
  res.attachment('resume-template.docx').send(await Packer.toBuffer(doc));
}
