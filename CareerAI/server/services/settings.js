import { query } from '../config/db.js';

export async function getSettings() {
  const rows = await query('SELECT setting_key, setting_value FROM app_settings');
  const s = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
  return {
    registration_enabled: s.registration_enabled !== 'false',
    ai_enabled: s.ai_enabled !== 'false',
    ai_daily_limit: Number(s.ai_daily_limit ?? 40),
  };
}
