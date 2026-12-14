import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Button, IconButton, TextField } from '@mui/material';
import { Mic, Trash2 } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { AiButton, Async, Bar, Bullets, Card, Empty, Page, Ring, Section } from '../../components/common/ui.jsx';
import Field from '../../components/forms/Field.jsx';
import { api } from '../../services/api.js';
import { date, label, opts } from '../../utils/format.js';

const TYPES = opts('technical', ['hr', 'HR'], 'behavioral', 'coding');
const typeLabel = (t) => TYPES.find((x) => x.value === t).label;
export default function Interviews() {
  const [params] = useSearchParams();
  const state = useFetch('/interviews/history');
  const { control, handleSubmit, setError } = useForm({ defaultValues: { career_role: params.get('role') ?? '', experience_level: 'fresher', interview_type: 'technical' } });
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const navigate = useNavigate();
  return (
    <Page title="Interview practice" subtitle="Five questions at a time, with feedback on every answer. Feedback is for practice only and is not a hiring decision.">
      <Card title="New practice interview"><form noValidate onSubmit={handleSubmit(async (v) => { const r = await run(() => api.post('/interviews/start', v), { setError }); if (r) navigate(`/app/interviews/${r.id}`); })} className="grid items-start gap-4 md:grid-cols-[2fr_1fr_1fr_auto]"><Field control={control} name="career_role" label="Role" required placeholder="For example Data Analyst" /><Field control={control} name="experience_level" label="Level" type="select" required options={opts('fresher', 'junior', ['mid', 'Mid-level'], 'senior')} /><Field control={control} name="interview_type" label="Type" type="select" required options={TYPES} /><AiButton type="submit" busy={busy}>Start</AiButton></form></Card>
      <Card title="History"><Async state={state} rows={1}>{(d) => d.length ? <ul className="divide-y divide-[var(--line)]">{d.map((s) => <li key={s.id} className="flex items-center gap-2"><Link to={`/app/interviews/${s.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-[var(--soft)]"><span className="min-w-0"><span className="block truncate font-semibold">{s.career_role}</span><span className="muted text-sm">{typeLabel(s.interview_type)}, {date(s.created_at)}</span></span><span className="shrink-0 font-bold">{s.status === 'completed' ? `${s.overall_score}/100` : `Resume (${s.answered}/5)`}</span></Link><IconButton aria-label={`Delete ${s.career_role} interview`} onClick={async () => (await confirm({ title: 'Delete this interview?', text: 'Your answers and feedback will be removed.' })) && run(async () => { await api.delete(`/interviews/${s.id}`); await state.reload(); })}><Trash2 size={17} /></IconButton></li>)}</ul> : <Empty icon={Mic} title="No interviews yet" text="Start one above. You can stop and resume at any time." />}</Async></Card>
    </Page>
  );
}
export function Interview() {
  const { id } = useParams();
  const state = useFetch(`/interviews/${id}`);
  const [answer, setAnswer] = useState('');
  const { busy, run } = useAction();
  return <Async state={state}>{(s) => {
    const next = s.questions.find((q) => q.score === null), done = s.questions.filter((q) => q.score !== null);
    const submit = async (e) => { e.preventDefault(); if (await run(async () => state.setData(await api.post('/interviews/answer', { question_id: next.id, answer })))) setAnswer(''); };
    return <Page title={s.career_role} subtitle={`${typeLabel(s.interview_type)} interview, ${label(s.experience_level).toLowerCase()} level`} actions={<Button component={Link} to="/app/interviews" variant="outlined">All interviews</Button>}>
      {next ? <Card><div className="mb-4"><Bar value={done.length * 20} label="Interview progress" /></div><p className="muted text-sm font-semibold">Question {next.position} of {s.questions.length}, {next.focus_area}</p><h2 className="mt-2 whitespace-pre-wrap text-xl font-bold">{next.question_text}</h2>
        <form onSubmit={submit} className="mt-5"><TextField label="Your answer" multiline minRows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={Boolean(busy)} slotProps={{ htmlInput: { maxLength: 6000, style: s.interview_type === 'coding' ? { fontFamily: 'monospace' } : undefined } }} helperText={`${answer.length} of 6000 characters. Answers cannot be changed after you submit.`} /><div className="mt-3"><AiButton type="submit" busy={busy} disabled={!answer.trim()}>Submit answer</AiButton></div></form></Card>
        : <Card className="flex flex-wrap items-center gap-5"><Ring value={s.overall_score} size={120} caption="overall" /><div><h2 className="text-xl font-bold">Interview complete</h2><p className="muted max-w-lg text-sm">This is the average of your five answers. Use the feedback below, then try again to see whether you improve.</p></div></Card>}
      {[...done].reverse().map((q) => <Card key={q.id}><div className="flex gap-4"><Ring value={q.score} size={60} caption="Answer score" /><div className="min-w-0 flex-1"><p className="muted text-sm">Question {q.position}</p><h3 className="whitespace-pre-wrap font-bold">{q.question_text}</h3></div></div>
        <div className="mt-5 grid gap-5 md:grid-cols-2"><Section title="Your answer"><p className="whitespace-pre-wrap text-sm">{q.answer_text}</p></Section><Section title="A stronger answer"><p className="whitespace-pre-wrap text-sm">{q.feedback.better_answer}</p></Section><Section title="Content feedback"><p className="text-sm">{q.feedback.technical_feedback}</p></Section><Section title="Communication feedback"><p className="text-sm">{q.feedback.communication_feedback}</p></Section><Section title="Improve by"><Bullets items={q.feedback.improvements} /></Section></div></Card>)}
    </Page>;
  }}</Async>;
}
