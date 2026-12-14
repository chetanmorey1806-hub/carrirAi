export const date = (v) => (v ? new Date(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const dateTime = (v) => (v ? new Date(v).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '-');
export const label = (v) => (v ? String(v).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '-');
export const ROLE = { student: 'Student', professional: 'Professional', job_seeker: 'Job seeker', admin: 'Administrator' };
export const LEVEL = ['None', 'Beginner', 'Intermediate', 'Advanced'];
export const INDUSTRIES = ['Technology', 'Business', 'Finance', 'Healthcare', 'Design', 'Education', 'Engineering', 'Marketing', 'Government'];
export const INTERESTS = ['Technology', 'Business', 'Finance', 'Healthcare', 'Design', 'Education', 'Engineering', 'Government Careers'];
export const opts = (...v) => v.map((x) => (Array.isArray(x) ? { value: x[0], label: x[1] } : { value: x, label: label(x) }));
/** Last n days with zeroes filled in. Days are UTC, matching the API. */
export function fillDays(rows, key, n) {
  const map = new Map(rows.map((r) => [r.day, Number(r[key])]));
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.now() - (n - 1 - i) * 864e5).toISOString().slice(0, 10); return { name: d.slice(8) + '/' + d.slice(5, 7), value: map.get(d) ?? 0 }; });
}
