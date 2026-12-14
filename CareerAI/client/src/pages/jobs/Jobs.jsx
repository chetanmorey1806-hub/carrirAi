import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, IconButton, MenuItem, Tab, Tabs, TextField } from '@mui/material';
import { Bookmark, BookmarkCheck, Briefcase, ExternalLink, MapPin } from 'lucide-react';
import { useAction, useDebounced, useFetch } from '../../hooks/useApi.js';
import { Async, Card, Empty, Note, Page, Pager, Section, Tags } from '../../components/common/ui.jsx';
import { api } from '../../services/api.js';
import { date, label, opts } from '../../utils/format.js';

const STATUS = opts('applied', 'interviewing', ['offer', 'Offer received'], 'rejected', 'withdrawn');
const EMPTY = { search: '', location: '', skills: '', type: '', experience: '', work_mode: '' };
const SaveJob = ({ job, onChange }) => { const { run } = useAction(); const saved = Boolean(job.saved); return <IconButton aria-label={saved ? `Unsave ${job.title}` : `Save ${job.title}`} onClick={() => run(async () => onChange((await api.post('/jobs/save', { job_id: job.id, saved: !saved })).saved))}>{saved ? <BookmarkCheck size={20} className="accent" /> : <Bookmark size={20} />}</IconButton>; };
const JobCard = ({ j, onSave }) => <Card className="flex flex-col"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><Link to={`/app/jobs/${j.id}`} className="text-lg font-bold hover:underline">{j.title}</Link><p className="font-medium">{j.company}</p></div><SaveJob job={j} onChange={onSave} /></div><p className="muted my-2 flex items-center gap-1.5 text-sm"><MapPin size={15} />{j.location}, {label(j.work_mode).toLowerCase()}</p><div className="flex-1"><Tags plain items={[label(j.type), label(j.experience_level), ...(j.skills ?? []).slice(0, 4)]} /></div><p className="muted mt-4 text-xs">{j.is_open === 0 ? 'Closed' : j.deadline ? `Apply by ${date(j.deadline)}` : `Posted ${date(j.created_at)}`}{j.application_status && `. Your status: ${label(j.application_status)}`}</p></Card>;

export default function Jobs() {
  const [tab, setTab] = useState('browse');
  return <Page title="Jobs and internships" subtitle="Every listing is added or approved by an administrator. You apply on the employer's own site."><Tabs value={tab} onChange={(_, v) => setTab(v)}><Tab value="browse" label="Browse" /><Tab value="saved" label="Saved" /><Tab value="applications" label="My applications" /></Tabs>{tab === 'browse' ? <Browse /> : tab === 'saved' ? <Saved /> : <Applications />}</Page>;
}
function Browse() {
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const params = useDebounced(f);
  const state = useFetch('/jobs', { ...Object.fromEntries(Object.entries(params).filter(([, v]) => v.trim())), page });
  const input = (name, text, options) => <TextField select={Boolean(options)} label={text} value={f[name]} onChange={(e) => { setF({ ...f, [name]: e.target.value }); setPage(1); }}>{options && [<MenuItem key="" value="">Any</MenuItem>, ...options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)]}</TextField>;
  return <><Card><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{input('search', 'Title or company')}{input('location', 'Location')}{input('skills', 'Skills, separated by commas')}{input('type', 'Type', opts('job', 'internship'))}{input('experience', 'Experience', opts('fresher', 'junior', ['mid', 'Mid-level'], 'senior'))}{input('work_mode', 'Work mode', opts(['onsite', 'On site'], 'remote', 'hybrid'))}</div></Card>
    <Async state={state}>{(d) => d.items.length ? <><p className="muted text-sm">{d.total} {d.total === 1 ? 'listing' : 'listings'}</p><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{d.items.map((j) => <JobCard key={j.id} j={j} onSave={(saved) => state.setData((x) => ({ ...x, items: x.items.map((y) => (y.id === j.id ? { ...y, saved } : y)) }))} />)}</div><Pager data={d} onChange={setPage} /></> : <div className="card"><Empty icon={Briefcase} title="No listings found" text={Object.values(f).some(Boolean) ? 'Try removing a filter.' : 'There are no open listings right now. Check back soon.'} action={Object.values(f).some(Boolean) && <Button onClick={() => setF(EMPTY)}>Clear filters</Button>} /></div>}</Async></>;
}
function Saved() {
  const state = useFetch('/jobs/saved');
  return <Async state={state}>{(d) => d.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{d.map((j) => <JobCard key={j.id} j={j} onSave={state.reload} />)}</div> : <div className="card"><Empty icon={Bookmark} title="No saved jobs" text="Use the bookmark on any listing to keep it here." /></div>}</Async>;
}
function Applications() {
  const state = useFetch('/jobs/applications');
  return <Async state={state}>{(d) => d.length ? <Card><ul className="divide-y divide-[var(--line)]">{d.map((a) => <li key={a.job_id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><Link to={`/app/jobs/${a.job_id}`} className="font-bold hover:underline">{a.title}</Link><p className="muted text-sm">{a.company}, updated {date(a.updated_at)}</p>{a.notes && <p className="text-sm">{a.notes}</p>}</div><span className="tag">{STATUS.find((s) => s.value === a.status).label}</span></li>)}</ul></Card> : <div className="card"><Empty icon={Briefcase} title="No applications tracked" text="After applying on an employer's site, open the listing here and record your status." /></div>}</Async>;
}
export function Job() {
  const { id } = useParams();
  const state = useFetch(`/jobs/${id}`);
  return <Async state={state}>{(j) => (
    <Page title={j.title} subtitle={`${j.company}, ${j.location}`} actions={<><SaveJob job={j} onChange={(saved) => state.setData((d) => ({ ...d, saved }))} />{j.is_open ? <Button variant="contained" component="a" href={j.apply_url} target="_blank" rel="noreferrer noopener" endIcon={<ExternalLink size={16} />}>Apply on employer site</Button> : null}</>}>
      {!j.is_open && <Note>This listing is closed.</Note>}
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]"><div className="space-y-4"><Card title="About the role"><p className="whitespace-pre-wrap">{j.description}</p></Card>{(j.company_about || j.company_website) && <Card title={`About ${j.company}`}>{j.company_about && <p className="whitespace-pre-wrap">{j.company_about}</p>}{j.company_website && <a className="accent mt-2 inline-block font-semibold hover:underline" href={j.company_website} target="_blank" rel="noreferrer noopener">Company website</a>}</Card>}</div>
        <div className="space-y-4"><Card><div className="space-y-4"><Section title="Details"><dl className="grid grid-cols-2 gap-y-1.5 text-sm">{[['Type', label(j.type)], ['Experience', label(j.experience_level)], ['Work mode', label(j.work_mode)], ['Pay', j.salary_text ?? 'Not stated'], ['Deadline', j.deadline ? date(j.deadline) : 'Not stated']].map(([k, v]) => <div key={k} className="contents"><dt className="muted">{k}</dt><dd>{v}</dd></div>)}</dl></Section><Section title="Skills"><Tags items={j.skills} empty="Not listed" /></Section></div></Card><Tracker key={j.application_status} job={j} reload={state.reload} /></div></div>
    </Page>)}</Async>;
}
function Tracker({ job, reload }) {
  const [status, setStatus] = useState(job.application_status ?? 'applied');
  const [notes, setNotes] = useState(job.application_notes ?? '');
  const { busy, run } = useAction();
  const save = (s) => run(async () => { await api.put(`/jobs/${job.id}/application`, { status: s, notes }); await reload(); }, { success: s ? 'Application status saved' : 'Removed from your tracker' });
  return <Card title="Track your application"><p className="muted mb-4 text-sm">CareerAI does not submit applications. Apply on the employer's site, then record it here for yourself.</p><div className="space-y-3"><TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>{STATUS.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}</TextField><TextField label="Notes" multiline minRows={2} value={notes} onChange={(e) => setNotes(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} /><Button fullWidth variant="outlined" loading={Boolean(busy)} onClick={() => save(status)}>{job.application_status ? 'Update' : 'I have applied'}</Button>{job.application_status && <Button fullWidth color="error" onClick={() => save(null)}>Stop tracking</Button>}</div></Card>;
}
