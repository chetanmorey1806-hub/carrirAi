import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Accordion, AccordionDetails, AccordionSummary, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from '@mui/material';
import { ChevronDown, Download, Map, RefreshCw, Trash2 } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { AiButton, Async, Bar, Bullets, Card, Empty, Page, Resources, Section } from '../../components/common/ui.jsx';
import Field from '../../components/forms/Field.jsx';
import { api } from '../../services/api.js';
import { downloadFile } from '../../utils/download.js';
import { date, label, opts } from '../../utils/format.js';

const IDEAS = ['Full Stack Developer', 'MERN Stack Developer', 'React Developer', 'Python Developer', 'Data Analyst', 'Data Scientist', 'AI Engineer', 'Machine Learning', 'Cybersecurity', 'Cloud Computing', 'Digital Marketing'];
function GenerateDialog({ from, role, onClose }) {
  const { control, handleSubmit, setValue, setError } = useForm({ defaultValues: { target_role: from?.target_role ?? role ?? '', level: from?.level ?? 'beginner', hours_per_week: from?.hours_per_week ?? 10 } });
  const { busy, run } = useAction();
  const navigate = useNavigate();
  const submit = async (v) => { const r = await run(() => api.post('/roadmaps/generate', { ...v, hours_per_week: Number(v.hours_per_week), from_roadmap_id: from?.id ?? null }), { success: 'Roadmap ready', setError }); if (r) { onClose(); navigate(`/app/roadmaps/${r.id}`); } };
  return <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm"><form onSubmit={handleSubmit(submit)} noValidate><DialogTitle>{from ? 'Generate an updated roadmap' : 'Create a roadmap'}</DialogTitle><DialogContent><div className="grid gap-4 pt-2">
    {from && <p className="muted text-sm">Topics you completed are taken into account. Your current roadmap is kept.</p>}
    <Field control={control} name="target_role" label="What do you want to become or learn?" required rules={{ minLength: { value: 2, message: 'Enter a role or subject' } }} />
    {!from && <div className="flex flex-wrap gap-1.5">{IDEAS.map((x) => <button type="button" key={x} className="tag tag-plain hover:bg-[var(--soft)]" onClick={() => setValue('target_role', x)}>{x}</button>)}</div>}
    <div className="grid gap-4 sm:grid-cols-2"><Field control={control} name="level" label="Starting level" type="select" required options={opts('beginner', 'intermediate', 'advanced')} /><Field control={control} name="hours_per_week" label="Hours per week" type="number" required rules={{ min: { value: 1, message: 'At least 1' }, max: { value: 60, message: 'At most 60' } }} /></div>
    {busy && <p className="muted text-sm" role="status">Building your roadmap. This can take up to a minute.</p>}</div></DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={onClose} disabled={Boolean(busy)}>Cancel</Button><AiButton type="submit" busy={busy}>Generate</AiButton></DialogActions></form></Dialog>;
}
export default function Roadmaps() {
  const [params] = useSearchParams();
  const role = params.get('role');
  const [open, setOpen] = useState(Boolean(role));
  const state = useFetch('/roadmaps');
  const confirm = useConfirm();
  const { run } = useAction();
  return (
    <Page title="Learning roadmaps" subtitle="Step-by-step plans sized to the hours you have." actions={<AiButton onClick={() => setOpen(true)}>New roadmap</AiButton>}>
      <Async state={state}>{(d) => d.length ? <div className="grid gap-4 md:grid-cols-2">{d.map((r) => <Card key={r.id}><div className="flex items-start justify-between gap-2"><Link to={`/app/roadmaps/${r.id}`} className="text-lg font-bold hover:underline">{r.title}</Link><IconButton aria-label={`Delete ${r.title}`} onClick={async () => (await confirm({ title: 'Delete this roadmap?', text: 'Your progress on it will be lost.' })) && run(async () => { await api.delete(`/roadmaps/${r.id}`); await state.reload(); }, { success: 'Roadmap deleted' })}><Trash2 size={17} /></IconButton></div><p className="muted mb-4 text-sm">{label(r.level)}, about {r.duration_weeks} weeks at {r.hours_per_week} h/week. Created {date(r.created_at)}.</p><Bar value={r.percent} label={r.title} /><div className="mt-3 flex items-center justify-between"><span className="muted text-sm">{r.completed} of {r.total} topics</span><Button component={Link} to={`/app/roadmaps/${r.id}`} size="small">{r.completed === 0 ? 'Start learning' : r.percent === 100 ? 'Review' : 'Resume learning'}</Button></div></Card>)}</div> : <div className="card"><Empty icon={Map} title="No roadmaps yet" text="Tell us the role you want and how much time you have." action={<Button variant="outlined" onClick={() => setOpen(true)}>Create your first roadmap</Button>} /></div>}</Async>
      {open && <GenerateDialog role={role} onClose={() => setOpen(false)} />}
    </Page>
  );
}
export function Roadmap() {
  const { id } = useParams();
  return <RoadmapView key={id} id={id} />;
}
function RoadmapView({ id }) {
  const state = useFetch(`/roadmaps/${id}`);
  const [regen, setRegen] = useState(false);
  const [openTopic, setOpenTopic] = useState(undefined);
  const { busy, run } = useAction();
  const toggle = (topic) => run(async () => {
    const completed = !topic.completed;
    const p = await api.put(`/roadmaps/${id}/progress`, { module_id: topic.id, completed });
    state.setData((d) => { const phases = d.phases.map((ph) => ({ ...ph, topics: ph.topics.map((t) => (t.id === topic.id ? { ...t, completed } : t)) })); return { ...d, ...p, phases, next_topic_id: phases.flatMap((x) => x.topics).find((t) => !t.completed)?.id ?? null }; });
  }, { key: topic.id });
  return <Async state={state}>{(r) => {
    const current = openTopic === undefined ? r.next_topic_id : openTopic;
    return <Page title={r.title} subtitle={r.summary} actions={<><Button variant="outlined" startIcon={<Download size={17} />} loading={busy === 'pdf'} onClick={() => run(() => downloadFile(`/roadmaps/${id}/pdf`, `roadmap-${id}.pdf`), { key: 'pdf' })}>PDF</Button><Button variant="outlined" startIcon={<RefreshCw size={17} />} onClick={() => setRegen(true)}>Generate updated</Button></>}>
      <Card><div className="mb-2 flex justify-between text-sm"><span className="font-bold">{r.percent}% complete</span><span className="muted">{r.completed} of {r.total} topics, about {r.duration_weeks} weeks</span></div><Bar value={r.percent} label="Roadmap progress" /></Card>
      {r.phases.map((p) => <section key={p.number}><h2 className="mb-3 mt-6 text-lg font-bold">Phase {p.number}: {p.title}</h2><div className="space-y-2">{p.topics.map((t) => (
        <div key={t.id} className="flex items-start gap-1"><Checkbox checked={t.completed} disabled={busy === t.id} onChange={() => toggle(t)} slotProps={{ input: { 'aria-label': `Mark ${t.title} as completed` } }} sx={{ mt: 0.5 }} />
          <Accordion disableGutters elevation={0} expanded={current === t.id} onChange={(_, o) => setOpenTopic(o ? t.id : null)} className="card !min-w-0 flex-1 before:!hidden"><AccordionSummary expandIcon={<ChevronDown size={18} />}><span className={`font-semibold ${t.completed ? 'muted line-through' : ''}`}>{t.title}</span><span className="muted ml-3 shrink-0 text-sm">{t.estimated_hours} h</span></AccordionSummary>
            <AccordionDetails>{t.kind === 'topic' ? <div className="grid gap-5 md:grid-cols-2"><Section title="What it covers"><Bullets items={t.subtopics} /></Section><Section title="Key idea"><p className="text-sm">{t.theory}</p></Section><Section title="Practical example"><p className="whitespace-pre-wrap text-sm">{t.practical_example}</p></Section><Section title="Assignment"><p className="text-sm">{t.assignment}</p></Section><Section title="Interview questions"><Bullets items={t.interview_questions} /></Section>{t.resources.length > 0 && <Section title="Resources"><Resources items={t.resources} /></Section>}</div> : <p className="text-sm">{t.theory}</p>}</AccordionDetails></Accordion></div>))}</div></section>)}
      {regen && <GenerateDialog from={r} onClose={() => setRegen(false)} />}
    </Page>;
  }}</Async>;
}
