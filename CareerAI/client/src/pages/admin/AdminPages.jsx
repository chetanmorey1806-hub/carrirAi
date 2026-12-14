import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@mui/material';
import { Download } from 'lucide-react';
import { useAction, useDebounced, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { Async, Card, Empty, Note, Page } from '../../components/common/ui.jsx';
import { ScoreBars, Trend } from '../../components/common/charts.jsx';
import DataTable, { SearchBox } from '../../components/common/DataTable.jsx';
import Field from '../../components/forms/Field.jsx';
import { api } from '../../services/api.js';
import { downloadFile } from '../../utils/download.js';
import { dateTime, fillDays, label, opts, ROLE } from '../../utils/format.js';

const n = (v) => Number(v).toLocaleString();
const Stat = ({ title, value }) => <div className="card p-4"><p className="muted text-sm">{title}</p><p className="mt-1 text-2xl font-extrabold">{n(value)}</p></div>;
const features = (rows, key) => rows.map((f) => ({ name: label(f.feature), value: Number(f[key]) }));

export function AdminDashboard() {
  const state = useFetch('/admin/dashboard');
  return <Page title="Admin dashboard" subtitle="Live totals from the database."><Async state={state} rows={6}>{({ totals: t, ...d }) => <>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{[['Total users', t.total_users], ['Active in 30 days', t.active_users], ['Students', t.students], ['Job seekers', t.job_seekers], ['Professionals', t.professionals], ['Assessments completed', t.assessments], ['AI requests', t.ai_requests], ['Roadmaps generated', t.roadmaps], ['Resumes analysed', t.resume_analyses], ['Interview sessions', t.interviews]].map(([k, v]) => <Stat key={k} title={k} value={v} />)}</div>
    <div className="grid gap-4 lg:grid-cols-2"><Card title="New users, last 30 days"><Trend label="New users" data={fillDays(d.signups, 'count', 30)} /></Card><Card title="AI requests, last 30 days"><Trend label="AI requests" data={fillDays(d.ai_daily, 'count', 30)} /></Card></div>
    <Card title="AI requests by feature">{d.features.length ? <ScoreBars label="Requests" unit="" max={null} data={features(d.features, 'count')} /> : <Empty title="No AI requests yet" />}</Card></>}</Async></Page>;
}
export function AdminAi() {
  const [page, setPage] = useState(1);
  const state = useFetch('/admin/ai-usage', { page });
  return <Page title="AI usage" subtitle="Totals cover the last 30 days. Prompts and answers are never logged here."><Async state={state}>{(d) => <>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{[['Requests', d.summary.requests], ['Failed', d.summary.failures], ['Input tokens', d.summary.prompt_tokens], ['Output tokens', d.summary.output_tokens], ['Average time (ms)', d.summary.avg_ms]].map(([k, v]) => <Stat key={k} title={k} value={v} />)}</div>
    {d.by_feature.length > 0 && <Card title="Tokens by feature"><ScoreBars label="Tokens" unit="" max={null} data={features(d.by_feature, 'tokens')} /></Card>}
    <Card title="Request log"><DataTable data={d} onPage={setPage} columns={[['created_at', 'Time', 'dateTime'], ['email', 'User'], ['feature', 'Feature', 'label'], ['prompt_tokens', 'Input'], ['output_tokens', 'Output'], ['duration_ms', 'ms'], ['status', 'Status', 'label'], ['error_message', 'Error']]} /></Card></>}</Async></Page>;
}
export function AdminRoadmaps() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const state = useFetch('/admin/roadmaps', { search: useDebounced(search), page });
  const confirm = useConfirm();
  const { run } = useAction();
  return <Page title="Roadmaps"><Card><div className="mb-4 max-w-sm"><SearchBox label="Title, role or email" value={search} onChange={(v) => { setSearch(v); setPage(1); }} /></div><Async state={state}>{(d) => <DataTable data={{ ...d, items: d.items.map((r) => ({ ...r, progress: `${r.completed}/${r.total}` })) }} onPage={setPage} nameOf={(r) => r.title} columns={[['title', 'Title'], ['target_role', 'Role'], ['email', 'User'], ['level', 'Level', 'label'], ['progress', 'Progress'], ['created_at', 'Created', 'date']]} onDelete={async (r) => (await confirm({ title: 'Delete this roadmap?', text: `"${r.title}" belongs to ${r.email}. Their progress will be lost.` })) && run(async () => { await api.delete(`/admin/roadmaps/${r.id}`); await state.reload(); }, { success: 'Deleted' })} />}</Async></Card></Page>;
}
export function AdminAnnouncements() {
  const state = useFetch('/admin/notifications');
  const { control, handleSubmit, setError, reset } = useForm({ defaultValues: { title: '', message: '', link: '', role: '' } });
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const send = async (v) => { if (!(await confirm({ title: 'Send this announcement?', text: `It goes to ${v.role ? `every active ${ROLE[v.role].toLowerCase()}` : 'every active user'} immediately and cannot be recalled.`, action: 'Send' }))) return; const r = await run(() => api.post('/admin/notifications', v), { success: 'Announcement sent', setError }); if (r) { reset(); state.reload(); } };
  return <Page title="Announcements" subtitle="Appear in each user's notification list."><div className="grid items-start gap-4 lg:grid-cols-2"><Card title="New announcement"><form noValidate onSubmit={handleSubmit(send)} className="space-y-4"><Field control={control} name="title" label="Title" required /><Field control={control} name="message" label="Message" required multiline minRows={4} /><Field control={control} name="role" label="Only for" type="select" options={opts(...Object.entries(ROLE))} helper="Leave unset to send to everyone" /><Field control={control} name="link" label="Link (optional)" placeholder="/app/jobs" helper="An in-app path" /><Button type="submit" variant="contained" loading={Boolean(busy)}>Send announcement</Button></form></Card>
    <Card title="Sent"><Async state={state} rows={1}>{(d) => d.length ? <ul className="divide-y divide-[var(--line)]">{d.map((a) => <li key={a.id} className="py-3"><p className="font-semibold">{a.title}</p><p className="text-sm">{a.message}</p><p className="muted text-xs">{dateTime(a.created_at)}, read by {n(a.read_count)} of {n(a.recipients)}</p></li>)}</ul> : <Empty title="No announcements yet" />}</Async></Card></div></Page>;
}
export function AdminReports() {
  const { busy, run } = useAction();
  return <Page title="Reports" subtitle="Download current data as CSV."><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[['users', 'Users', 'Account details, roles and activity dates.'], ['assessments', 'Assessment results', 'Every completed attempt with its score.'], ['recommendations', 'Career recommendations', 'How often each career is recommended.'], ['skills', 'Skills', 'How many users list each skill, and their average level.'], ['ai_usage', 'AI usage', 'Requests and tokens by day and feature.']].map(([k, t, d]) => <Card key={k}><h2 className="font-bold">{t}</h2><p className="muted mb-4 mt-1 text-sm">{d}</p><Button variant="outlined" startIcon={<Download size={16} />} loading={busy === k} onClick={() => run(() => downloadFile(`/admin/reports/${k}`, `${k}.csv`, { format: 'csv' }), { key: k })}>Download CSV</Button></Card>)}</div><Note>User and assessment reports contain personal data. Store and share them carefully.</Note></Page>;
}
export function AdminSettings() {
  const state = useFetch('/admin/settings');
  return <Page title="Settings"><Async state={state} rows={1}>{(d) => <SettingsForm d={d} onSaved={state.setData} />}</Async></Page>;
}
function SettingsForm({ d, onSaved }) {
  const { control, handleSubmit, setError } = useForm({ defaultValues: d });
  const { busy, run } = useAction();
  return <div className="grid items-start gap-4 lg:grid-cols-2"><Card title="Application"><form noValidate className="flex flex-col items-start gap-4" onSubmit={handleSubmit((v) => run(async () => onSaved(await api.put('/admin/settings', { registration_enabled: v.registration_enabled, ai_enabled: v.ai_enabled, ai_daily_limit: Number(v.ai_daily_limit) })), { success: 'Settings saved', setError }))}><Field control={control} name="registration_enabled" label="Allow new registrations" type="switch" /><Field control={control} name="ai_enabled" label="AI features on" type="switch" /><Field control={control} name="ai_daily_limit" label="AI requests per user per day" type="number" required /><Button type="submit" variant="contained" loading={Boolean(busy)}>Save settings</Button></form></Card>
    <Card title="Server configuration"><dl className="grid grid-cols-2 gap-y-2 text-sm"><dt className="muted">Gemini API key</dt><dd>{d.ai_configured ? 'Configured' : 'Not configured'}</dd><dt className="muted">AI model</dt><dd>{d.ai_model}</dd><dt className="muted">Email sending</dt><dd>{d.email_configured ? 'Configured' : 'Not configured'}</dd></dl><p className="muted mt-4 text-sm">These are set in the server's .env file and cannot be changed or viewed here.</p></Card></div>;
}
