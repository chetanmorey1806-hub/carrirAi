export const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });

/** Read ?page & ?limit safely. */
export function paging(req, defaultLimit = 10, max = 100) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(req.query.limit, 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}
export const paged = (items, total, { page, limit }) => ({ items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });

/** Escape % and _ so user input is matched literally in LIKE. */
export const like = (s) => `%${String(s).slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`;

/** CSV with protection against spreadsheet formula injection. */
export function toCsv(rows) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const cell = (v) => {
    if (v === null || v === undefined) return '';
    let s = v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n');
}
