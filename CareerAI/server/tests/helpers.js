// Integration-test harness: real Express app + real MySQL test database + local stand-in for the Gemini HTTP API.
// Set TEST_DB_USER, TEST_DB_PASSWORD (and optionally TEST_DB_HOST, TEST_DB_PORT, TEST_DB_NAME).
import http from 'node:http';
import { execFileSync } from 'node:child_process';

const t = process.env;
const name = t.TEST_DB_NAME || 'careerai_test';
if (!name.endsWith('_test')) throw new Error('TEST_DB_NAME must end with _test: the tests ERASE that database');
export const gemini = { mode: 'ok', requests: [] };

/** Smallest value that satisfies a JSON Schema. */
function sample(s) {
  if (s.enum) return s.enum[0];
  if (s.type === 'object') return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, sample(v)]));
  if (s.type === 'array') return Array.from({ length: Math.max(s.minItems ?? 0, 1) }, () => sample(s.items));
  if (s.type === 'integer') return Math.max(s.minimum ?? 1, 1);
  return 'Sample text';
}
const ai = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (d) => (raw += d));
  req.on('end', () => {
    const body = JSON.parse(raw);
    gemini.requests.push({ url: req.url, body });
    res.setHeader('Content-Type', 'application/json');
    if (gemini.mode === 'down') { res.statusCode = 400; return res.end(JSON.stringify({ error: { code: 400, message: 'stub failure', status: 'INVALID_ARGUMENT' } })); }
    const schema = body.generationConfig?.responseJsonSchema;
    const text = gemini.mode === 'bad' ? '{"nope":true}' : schema ? JSON.stringify(gemini.reply ?? sample(schema)) : 'Sample **chat** reply';
    res.end(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } }));
  });
});
await new Promise((r) => ai.listen(0, '127.0.0.1', r));

Object.assign(t, {
  NODE_ENV: 'test', JWT_SECRET: 'test-secret-'.repeat(4), DB_HOST: t.TEST_DB_HOST || '127.0.0.1', DB_PORT: t.TEST_DB_PORT || '3306', DB_USER: t.TEST_DB_USER, DB_PASSWORD: t.TEST_DB_PASSWORD, DB_NAME: name, DB_SSL: 'false',
  GEMINI_API_KEY: 'test-key', GEMINI_BASE_URL: `http://127.0.0.1:${ai.address().port}`, AUTH_RATE_LIMIT: '500', AI_RATE_LIMIT: '500', SMTP_HOST: '', REQUIRE_EMAIL_VERIFICATION: 'false', COOKIE_SAMESITE: 'lax',
});
execFileSync(process.execPath, ['scripts/setup-db.js', '--force'], { env: t, cwd: new URL('..', import.meta.url) });

const { default: app } = await import('../app.js');
export const db = await import('../config/db.js');
const server = app.listen(0);
const base = () => `http://127.0.0.1:${server.address().port}/api`;

/** A tiny browser: keeps cookies and sends the CSRF header. */
export function browser(extra = {}) {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const form = body instanceof FormData;
    const res = await fetch(base() + path, { method, body: form ? body : body === undefined ? undefined : JSON.stringify(body), headers: { 'X-Requested-With': 'CareerAI', ...(form || body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }), ...extra, ...headers } });
    const set = res.headers.getSetCookie()[0];
    if (set) { call.setCookie = set; cookie = set.split(';')[0]; }
    const buf = Buffer.from(await res.arrayBuffer());
    const isJson = res.headers.get('content-type')?.includes('json');
    const json = isJson ? JSON.parse(buf) : null;
    return { status: res.status, data: json?.data, error: json?.error, buf, headers: res.headers };
  };
  return Object.assign(call, { get: (p, h) => call('GET', p, undefined, h), post: (p, b = {}, h) => call('POST', p, b, h), put: (p, b = {}, h) => call('PUT', p, b, h), del: (p, b) => call('DELETE', p, b) });
}
let n = 0;
export async function newUser(role = 'student') {
  const b = browser();
  const email = `user${++n}@example.com`;
  const r = await b.post('/auth/register', { full_name: `User ${n}`, email, password: 'Passw0rd1', role });
  if (r.status !== 201) throw new Error(JSON.stringify(r.error));
  return Object.assign(b, { id: r.data.user.id, email });
}
export async function newAdmin() {
  const b = await newUser();
  await db.query("UPDATE users SET role='admin' WHERE id=?", [b.id]);
  return b;
}
export async function shutdown() {
  server.closeAllConnections(); server.close(); ai.closeAllConnections(); ai.close();
  await db.pool.end();
}
