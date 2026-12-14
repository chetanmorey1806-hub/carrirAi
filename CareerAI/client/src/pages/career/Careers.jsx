import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, IconButton, InputAdornment, MenuItem, Tab, Tabs, TextField, Tooltip } from '@mui/material';
import { Bookmark, BookmarkCheck, ChevronDown, Compass, Search } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { AiButton, Async, Bullets, Card, Empty, Note, Page, Resources, Ring, Section, Tags } from '../../components/common/ui.jsx';
import { api } from '../../services/api.js';
import { date } from '../../utils/format.js';

const FACTOR = { skills: 'Skills', interests: 'Interests', education: 'Education', assessments: 'Test results', preferences: 'Goals and preferences' };
export function SaveCareer({ id, saved, onChange }) {
  const { run } = useAction();
  return <Tooltip title={saved ? 'Remove from saved' : 'Save career'}><IconButton aria-label={saved ? 'Remove from saved' : 'Save career'} onClick={() => run(async () => { const r = await (saved ? api.delete(`/career/categories/${id}/save`) : api.post(`/career/categories/${id}/save`)); onChange(r.saved); })}>{saved ? <BookmarkCheck className="accent" size={20} /> : <Bookmark size={20} />}</IconButton></Tooltip>;
}
export default function Careers() {
  const [tab, setTab] = useState(0);
  const recs = useFetch('/career/recommendations');
  const { busy, run } = useAction();
  const generate = () => run(async () => { const r = await api.post('/career/recommend'); recs.setData(r); }, { success: 'Your matches are ready' });
  return (
    <Page title="Career advisor" subtitle="Ranks careers against your skills, interests, education, test results and goals." actions={<AiButton busy={busy} onClick={generate}>{recs.data?.items.length ? 'Update my matches' : 'Find my matches'}</AiButton>}>
      <Tabs value={tab} onChange={(_, v) => setTab(v)}><Tab label="My top matches" /><Tab label="Explore all careers" /></Tabs>
      {tab === 0 ? <Async state={recs}>{(d) => d.items.length ? <div className="space-y-4">
        {d.notice && <Note>{d.notice}</Note>}
        <p className="muted text-sm">Generated {date(d.items[0].created_at)}. Scores are indicative suggestions. They are not a probability of success or a guarantee of employment.</p>
        {d.items.map((r, i) => <Match key={r.id} r={r} first={i === 0} onSave={(saved) => recs.setData((x) => ({ ...x, items: x.items.map((y) => (y.id === r.id ? { ...y, saved } : y)) }))} />)}
      </div> : <div className="card"><Empty icon={Compass} title="No matches yet" text="Add a few skills and interests to your profile first. Assessments make the result more accurate." action={<Button component={Link} to="/app/profile" variant="outlined">Update profile</Button>} /></div>}</Async> : <Explore />}
    </Page>
  );
}
function Match({ r, first, onSave }) {
  const [open, setOpen] = useState(first);
  const d = r.details;
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-4"><Ring value={r.match_score} size={76} caption="Match score" /><div className="min-w-0 flex-1"><Link to={`/app/careers/${r.career_id}`} className="text-xl font-extrabold hover:underline">{r.title}</Link><p className="muted text-sm">{r.industry}{r.source === 'ai' ? ', explanation written by AI' : ''}</p></div><SaveCareer id={r.career_id} saved={Boolean(r.saved)} onChange={onSave} /><Button onClick={() => setOpen(!open)} aria-expanded={open} endIcon={<ChevronDown size={17} className={`transition-transform ${open ? 'rotate-180' : ''}`} />}>{open ? 'Less' : 'Details'}</Button></div>
      <p className="mt-3">{d.explanation}</p>
      {open && <div className="line mt-5 grid gap-6 border-t pt-5 md:grid-cols-2">
        <Section title="How this score was worked out"><ul className="space-y-1 text-sm">{r.score_breakdown.map((b) => <li key={b.factor} className="flex justify-between"><span>{FACTOR[b.factor]} <span className="muted">(weight {b.weight}%)</span></span><strong>{b.score}</strong></li>)}</ul>{d.evidence < 100 && <p className="muted mt-2 text-xs">The total is reduced because some information is missing. Complete your profile and assessments for a fairer score.</p>}</Section>
        <Section title="Skills to develop"><Tags items={d.missing_skills} empty="You meet every listed requirement." /></Section>
        <Section title="Qualifications"><p className="text-sm">{d.qualifications || 'Varies by employer.'}</p></Section><Section title="About the field"><p className="text-sm">{d.industry_info}</p></Section>
        <Section title="Technical skills used"><Tags plain items={d.technical_skills} /></Section><Section title="Soft skills used"><Tags plain items={d.soft_skills} /></Section>
        <Section title="Where it can lead"><Bullets items={d.opportunities} /></Section><Section title="Next steps"><Bullets items={d.next_steps} /></Section>
        {d.suggested_projects.length > 0 && <Section title="Projects to try"><Bullets items={d.suggested_projects} /></Section>}<Section title="Learning resources"><Resources items={d.resources} /></Section>
        <div className="flex flex-wrap gap-2 md:col-span-2"><Button variant="contained" component={Link} to={`/app/skill-gap?career=${r.career_id}`}>Analyse skill gap</Button><Button variant="outlined" component={Link} to={`/app/roadmaps?role=${encodeURIComponent(r.title)}`}>Create roadmap</Button></div>
      </div>}
    </Card>
  );
}
function Explore() {
  const state = useFetch('/career/categories');
  const [q, setQ] = useState('');
  const [industry, setIndustry] = useState('');
  const industries = useMemo(() => [...new Set((state.data ?? []).map((c) => c.industry))].sort(), [state.data]);
  return <Async state={state} rows={6}>{(all) => {
    const list = all.filter((c) => (!industry || c.industry === industry) && `${c.title} ${c.description} ${c.skills.map((s) => s.name).join(' ')}`.toLowerCase().includes(q.toLowerCase()));
    return <><div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem]"><TextField label="Search careers or skills" value={q} onChange={(e) => setQ(e.target.value)} slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={17} /></InputAdornment> } }} /><TextField select label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)}><MenuItem value="">All industries</MenuItem>{industries.map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField></div>
      {list.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((c) => <Card key={c.id} className="flex flex-col"><div className="flex items-start justify-between gap-2"><Link to={`/app/careers/${c.id}`} className="text-lg font-bold hover:underline">{c.title}</Link><SaveCareer id={c.id} saved={c.saved} onChange={(saved) => state.setData((d) => d.map((x) => (x.id === c.id ? { ...x, saved } : x)))} /></div><p className="muted mb-4 flex-1 text-sm">{c.description}</p><Tags plain items={c.skills.slice(0, 4).map((s) => s.name)} /></Card>)}</div> : <div className="card"><Empty icon={Search} title="No careers match" text="Try a different word or industry." /></div>}</>;
  }}</Async>;
}
