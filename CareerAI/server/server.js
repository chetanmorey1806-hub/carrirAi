import app from './app.js';
import { env, assertEnv } from './config/env.js';
import { pool } from './config/db.js';
import { sendRoadmapReminders } from './services/events.js';

try {
  assertEnv();
  await pool.query('SELECT 1');
} catch (err) {
  console.error(`Could not start: ${err.message || err.code}`);
  process.exit(1);
}
const server = app.listen(env.port, () => console.log(`CareerAI API: http://localhost:${env.port}/api  (AI ${env.gemini.apiKey ? `on, ${env.gemini.model}` : 'off: GEMINI_API_KEY is empty'})`));

const remind = () => sendRoadmapReminders().catch((e) => console.error('Reminders failed:', e.message));
remind();
const timer = setInterval(remind, 6 * 3600_000);

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => {
  clearInterval(timer);
  server.close(() => pool.end().then(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
});
