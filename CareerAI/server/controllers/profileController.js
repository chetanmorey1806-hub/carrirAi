import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import { query, queryOne, transaction } from '../config/db.js';
import { ApiError, notFound } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { getProfile, PROFILE_FIELDS, getUserSkills } from '../models/profileModel.js';
import { storeFile, removeFile, filePath, mimeOf } from '../middleware/upload.js';
import { clearSession } from '../middleware/auth.js';
import { logActivity } from '../services/events.js';

export const show = async (req, res) => ok(res, await getProfile(req.user.id));

export async function update(req, res) {
  const id = req.user.id;
  const fields = PROFILE_FIELDS.filter((f) => f in req.body);
  const value = (f) => {
    const v = req.body[f];
    return v === '' || v === null || v === undefined ? null : Array.isArray(v) ? JSON.stringify(v) : v;
  };
  await transaction(async (c) => {
    if (req.body.full_name) await query('UPDATE users SET full_name = ? WHERE id = ?', [req.body.full_name, id], c);
    if (fields.length) await query(`UPDATE student_profiles SET ${fields.map((f) => `${f} = ?`).join(', ')} WHERE user_id = ?`, [...fields.map(value), id], c);
    await logActivity(id, 'profile', 'Updated profile', c);
  });
  ok(res, await getProfile(id));
}

/** Replaces the full skill list. Accepts [{ skill_id, level }]. */
export async function setSkills(req, res) {
  const map = new Map(req.body.skills.map((s) => [Number(s.skill_id), Number(s.level)]));
  await transaction(async (c) => {
    const ids = [...map.keys()];
    if (ids.length) {
      const found = await query('SELECT id FROM skills WHERE id IN (?)', [ids], c);
      if (found.length !== ids.length) throw new ApiError(422, 'One of the selected skills no longer exists', 'VALIDATION_ERROR');
      await query('DELETE FROM user_skills WHERE user_id = ? AND skill_id NOT IN (?)', [req.user.id, ids], c);
      await query('INSERT INTO user_skills (user_id, skill_id, level) VALUES ? ON DUPLICATE KEY UPDATE level = VALUES(level)', [ids.map((i) => [req.user.id, i, map.get(i)])], c);
    } else await query('DELETE FROM user_skills WHERE user_id = ?', [req.user.id], c);
    await logActivity(req.user.id, 'skills', `Updated skills (${ids.length} listed)`, c);
  });
  ok(res, await getUserSkills(req.user.id));
}

/** Shared CRUD for education and experience rows; columns are fixed here, never taken from the request. */
const history = (table, cols) => ({
  create: async (req, res) => {
    const r = await query(`INSERT INTO ${table} (user_id, ${cols.join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})`, [req.user.id, ...cols.map((c) => req.body[c] || null)]);
    ok(res, { id: r.insertId }, 201);
  },
  update: async (req, res) => {
    const r = await query(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ? AND user_id = ?`, [...cols.map((c) => req.body[c] || null), req.params.id, req.user.id]);
    if (!r.affectedRows) throw notFound('Entry');
    ok(res, { id: req.params.id });
  },
  remove: async (req, res) => {
    const r = await query(`DELETE FROM ${table} WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);
    if (!r.affectedRows) throw notFound('Entry');
    ok(res, { id: req.params.id });
  },
});
export const education = history('education_details', ['institution', 'degree', 'field_of_study', 'start_year', 'end_year', 'grade']);
export const experience = history('work_experience', ['company', 'job_title', 'start_date', 'end_date', 'description']);

const photoOf = async (id) => (await queryOne('SELECT photo_file FROM student_profiles WHERE user_id = ?', [id]))?.photo_file;
export async function uploadPhoto(req, res) {
  const old = await photoOf(req.user.id);
  await query('UPDATE student_profiles SET photo_file = ? WHERE user_id = ?', [await storeFile('photos', req.file), req.user.id]);
  await removeFile('photos', old);
  ok(res, { has_photo: true, photo_version: Date.now() });
}
export async function photo(req, res) {
  const name = await photoOf(req.user.id);
  if (!name || !fs.existsSync(filePath('photos', name))) throw notFound('Photo');
  res.type(mimeOf(name)).set('Cache-Control', 'private, max-age=3600');
  fs.createReadStream(filePath('photos', name)).pipe(res);
}

export async function purgeUser(userId) {
  const files = await query('SELECT stored_name FROM resumes WHERE user_id = ?', [userId]);
  const pic = await photoOf(userId);
  await query('DELETE FROM users WHERE id = ?', [userId]); // everything else cascades
  await Promise.all([...files.map((f) => removeFile('resumes', f.stored_name)), removeFile('photos', pic)]);
}
export async function deleteAccount(req, res) {
  const { password_hash } = await queryOne('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(req.body.password, password_hash))) throw new ApiError(422, 'Password is incorrect', 'VALIDATION_ERROR', { password: 'Incorrect password' });
  if (req.user.role === 'admin' && (await queryOne("SELECT COUNT(*) n FROM users WHERE role='admin' AND is_active=1")).n <= 1)
    throw new ApiError(409, 'The last administrator cannot be deleted', 'LAST_ADMIN');
  await purgeUser(req.user.id);
  clearSession(res);
  ok(res, { message: 'Account deleted' });
}
