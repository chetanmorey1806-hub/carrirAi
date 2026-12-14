import { query, queryOne, transaction } from '../config/db.js';
import { ApiError, notFound, badRequest } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { notify, logActivity } from '../services/events.js';

const GRACE_SECONDS = 20; // network allowance for the automatic submission
const SCORED = ['aptitude', 'technical'];

export async function list(req, res) {
  ok(res, await query(`SELECT a.id, a.title, a.type, a.description, a.duration_minutes,
      (SELECT COUNT(*) FROM assessment_questions q WHERE q.assessment_id = a.id AND q.is_active) AS question_count,
      (SELECT COUNT(*) FROM assessment_results r WHERE r.assessment_id = a.id AND r.user_id = ? AND r.status = 'completed') AS attempts,
      (SELECT r.id FROM assessment_results r WHERE r.assessment_id = a.id AND r.user_id = ? AND r.status = 'in_progress' AND r.expires_at > NOW() ORDER BY r.id DESC LIMIT 1) AS active_attempt
    FROM assessments a WHERE a.is_active HAVING question_count > 0 ORDER BY a.id`, [req.user.id, req.user.id]));
}

export async function show(req, res) {
  const a = await queryOne(`SELECT a.id, a.title, a.type, a.description, a.duration_minutes, COUNT(q.id) question_count, JSON_ARRAYAGG(q.category) cats
    FROM assessments a JOIN assessment_questions q ON q.assessment_id = a.id AND q.is_active WHERE a.id = ? AND a.is_active GROUP BY a.id`, [req.params.id]);
  if (!a) throw notFound('Assessment');
  const { cats, ...rest } = a;
  ok(res, { ...rest, categories: [...new Set(cats)] });
}

/** Starts an attempt or resumes the running one. Correct answers are never selected here. */
export async function start(req, res) {
  const a = await queryOne('SELECT * FROM assessments WHERE id = ? AND is_active', [req.params.id]);
  if (!a) throw notFound('Assessment');
  const attempt = await transaction(async (c) => {
    await query('SELECT id FROM users WHERE id = ? FOR UPDATE', [req.user.id], c); // one start at a time per user
    await query("UPDATE assessment_results SET status = 'expired' WHERE user_id = ? AND status = 'in_progress' AND expires_at < NOW() - INTERVAL ? SECOND", [req.user.id, GRACE_SECONDS], c);
    const running = await queryOne("SELECT * FROM assessment_results WHERE user_id = ? AND assessment_id = ? AND status = 'in_progress' AND expires_at > NOW()", [req.user.id, a.id], c);
    if (running) return running;
    const ids = (await query('SELECT id FROM assessment_questions WHERE assessment_id = ? AND is_active ORDER BY id', [a.id], c)).map((q) => q.id);
    if (!ids.length) throw new ApiError(409, 'This assessment has no questions yet', 'EMPTY');
    const r = await query('INSERT INTO assessment_results (user_id, assessment_id, question_ids, total_questions, started_at, expires_at) VALUES (?,?,?,?,NOW(),NOW() + INTERVAL ? MINUTE)', [req.user.id, a.id, JSON.stringify(ids), ids.length, a.duration_minutes], c);
    return queryOne('SELECT * FROM assessment_results WHERE id = ?', [r.insertId], c);
  });
  const questions = await query('SELECT id, category, question_text, options FROM assessment_questions WHERE id IN (?) ORDER BY id', [attempt.question_ids]);
  ok(res, { attempt_id: attempt.id, title: a.title, type: a.type, seconds_left: Math.max(0, Math.round((attempt.expires_at - Date.now()) / 1000)), questions });
}

function suggest(type, scores) {
  const sorted = Object.entries(scores).sort((x, y) => y[1] - x[1]);
  if (type === 'interest') return [`Your strongest interests right now: ${sorted.slice(0, 3).map(([k]) => k).join(', ')}.`, 'Explore careers in these areas, and try a small project in one of them to test your interest.'];
  if (type === 'personality') return [`You lean most towards: ${sorted.slice(0, 2).map(([k]) => k).join(' and ')}.`, 'These are preferences you reported today. They can change, and no pattern rules out any career.'];
  const weak = sorted.filter(([, v]) => v < 60).reverse();
  return weak.length ? weak.map(([k, v]) => `${k}: ${v}%. Review the explanations below, practise a few questions daily, then retake the assessment.`) : ['Solid performance in every category. Try harder material or a practical project next.'];
}

export async function submit(req, res) {
  const { attempt_id, answers } = req.body;
  const result = await transaction(async (c) => {
    const at = await queryOne(`SELECT r.*, a.type, a.title FROM assessment_results r JOIN assessments a ON a.id = r.assessment_id
      WHERE r.id = ? AND r.user_id = ? AND r.assessment_id = ? FOR UPDATE`, [attempt_id, req.user.id, req.params.id], c);
    if (!at) throw notFound('Attempt');
    if (at.status !== 'in_progress') throw new ApiError(409, 'This attempt has already been submitted', 'ALREADY_SUBMITTED');
    if (Date.now() > at.expires_at.getTime() + GRACE_SECONDS * 1000) return { expired: true };

    const questions = await query('SELECT id, category, options, correct_option FROM assessment_questions WHERE id IN (?)', [at.question_ids], c);
    const given = new Map(answers.map((a) => [Number(a.question_id), a.selected_option]));
    const scored = SCORED.includes(at.type);
    const cats = {};
    let correct = 0, answered = 0;
    const rows = questions.map((q) => {
      let sel = given.get(q.id);
      sel = Number.isInteger(sel) && sel >= 0 && sel < q.options.length ? sel : null;
      if (sel !== null) answered++;
      const good = scored ? Number(sel !== null && sel === q.correct_option) : null;
      const cat = (cats[q.category] ??= { got: 0, max: 0 });
      if (scored) { cat.got += good; cat.max += 1; correct += good; }
      else if (sel !== null) { cat.got += sel; cat.max += q.options.length - 1; }
      return [at.id, q.id, sel, good];
    });
    if (!scored && answered === 0) throw badRequest('Please answer at least one question');
    const scores = Object.fromEntries(Object.entries(cats).filter(([, v]) => v.max).map(([k, v]) => [k, Math.round((v.got / v.max) * 100)]));
    const score = scored ? Math.round((correct / questions.length) * 10000) / 100 : null;
    await query('INSERT INTO assessment_answers (result_id, question_id, selected_option, is_correct) VALUES ?', [rows], c);
    await query("UPDATE assessment_results SET status='completed', score=?, correct_count=?, category_scores=?, suggestions=?, completed_at=NOW() WHERE id=?",
      [score, scored ? correct : null, JSON.stringify(scores), JSON.stringify(suggest(at.type, scores)), at.id], c);
    await notify(req.user.id, 'assessment', 'Assessment complete', `Your results for "${at.title}" are ready.`, `/app/assessments/results/${at.id}`, c);
    await logActivity(req.user.id, 'assessment', `Completed ${at.title}`, c);
    return { result_id: at.id };
  });
  if (result.expired) {
    await query("UPDATE assessment_results SET status='expired' WHERE id=?", [attempt_id]);
    throw new ApiError(409, 'Time ran out before this attempt was submitted. Please start again.', 'EXPIRED');
  }
  ok(res, result);
}

export async function results(req, res) {
  ok(res, await query(`SELECT r.id, r.assessment_id, a.title, a.type, r.score, r.correct_count, r.total_questions, r.category_scores, r.completed_at
    FROM assessment_results r JOIN assessments a ON a.id = r.assessment_id WHERE r.user_id = ? AND r.status = 'completed' ORDER BY r.completed_at DESC, r.id DESC LIMIT 100`, [req.user.id]));
}

export async function result(req, res) {
  const r = await queryOne(`SELECT r.id, r.assessment_id, a.title, a.type, r.score, r.correct_count, r.total_questions, r.category_scores, r.suggestions, r.started_at, r.completed_at
    FROM assessment_results r JOIN assessments a ON a.id = r.assessment_id WHERE r.id = ? AND r.user_id = ? AND r.status = 'completed'`, [req.params.id, req.user.id]);
  if (!r) throw notFound('Result');
  r.review = SCORED.includes(r.type) ? await query(`SELECT q.id, q.category, q.question_text, q.options, q.correct_option, q.explanation, a.selected_option, a.is_correct
    FROM assessment_answers a JOIN assessment_questions q ON q.id = a.question_id WHERE a.result_id = ? ORDER BY q.id`, [r.id]) : [];
  ok(res, r);
}
