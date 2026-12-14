import { query, queryOne, transaction } from '../config/db.js';
import { notFound } from '../utils/ApiError.js';
import { ok } from '../utils/http.js';
import { generateChat, userData } from '../services/ai/gemini.js';
import { aiContext } from '../models/profileModel.js';

const own = async (id, uid) => (await queryOne('SELECT id, title FROM chat_sessions WHERE id = ? AND user_id = ?', [id, uid])) ?? Promise.reject(notFound('Chat'));

export async function send(req, res) {
  const { message, session_id } = req.body;
  const session = session_id ? await own(session_id, req.user.id) : null;
  const past = session ? (await query('SELECT role, content FROM chat_history WHERE session_id = ? ORDER BY id DESC LIMIT 20', [session.id])).reverse() : [];
  const reply = await generateChat({
    userId: req.user.id, history: [...past, { role: 'user', content: message }],
    system: `You are a friendly career assistant. Help with careers, learning, skills, resumes, interviews and job searching. If asked about something unrelated, say briefly that you focus on careers and offer a related way to help. Say so clearly when you are unsure or when information may be out of date, and suggest checking official sources. If someone seems to be in distress, respond with care and encourage them to contact someone they trust or local support services. Use short Markdown.\nBackground about this person, for personalisation only:\n${userData(await aiContext(req.user.id))}`,
  });
  // Saved only after a successful reply, so failed calls never leave half a conversation.
  const result = await transaction(async (c) => {
    const id = session?.id ?? (await query('INSERT INTO chat_sessions (user_id, title) VALUES (?,?)', [req.user.id, message.replace(/\s+/g, ' ').slice(0, 60)], c)).insertId;
    await query('INSERT INTO chat_history (session_id, role, content) VALUES (?,?,?)', [id, 'user', message], c);
    const r = await query('INSERT INTO chat_history (session_id, role, content) VALUES (?,?,?)', [id, 'assistant', reply], c);
    await query('UPDATE chat_sessions SET updated_at = NOW() WHERE id = ?', [id], c);
    return { session_id: id, message: { id: r.insertId, role: 'assistant', content: reply, created_at: new Date() } };
  });
  ok(res, result, 201);
}
export const sessions = async (req, res) => ok(res, await query('SELECT id, title, updated_at FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT 100', [req.user.id]));
export async function show(req, res) {
  const s = await own(req.params.sessionId, req.user.id);
  ok(res, { ...s, messages: await query('SELECT id, role, content, created_at FROM chat_history WHERE session_id = ? ORDER BY id', [s.id]) });
}
export async function remove(req, res) {
  const s = await own(req.params.sessionId, req.user.id);
  await query('DELETE FROM chat_sessions WHERE id = ?', [s.id]);
  ok(res, { id: s.id });
}
