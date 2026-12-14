import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@mui/material';
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { Async, Bar, Card, Page, Tags } from '../../components/common/ui.jsx';
import { api } from '../../services/api.js';
import { Disclaimer } from './Assessments.jsx';

export default function TakeAssessment() {
  const { id } = useParams();
  const info = useFetch(`/assessments/${id}`);
  const [attempt, setAttempt] = useState(null);
  const { busy, run } = useAction();
  if (attempt) return <Runner id={id} attempt={attempt} />;
  return <Async state={info}>{(a) => (
    <Page title={a.title} subtitle={a.description}><Card className="max-w-2xl"><p className="text-lg font-bold">{a.question_count} questions in {a.duration_minutes} minutes</p>
      <ul className="muted my-4 list-disc space-y-1.5 pl-5 text-sm"><li>The timer keeps running if you leave this page. You can come back while time remains.</li><li>You can move between questions and change answers until you submit.</li><li>Your answers are submitted automatically when time runs out.</li></ul>
      <div className="mb-5"><Tags items={a.categories} /></div><Button variant="contained" size="large" loading={Boolean(busy)} onClick={async () => { const r = await run(() => api.post(`/assessments/${id}/start`)); if (r) setAttempt(r); }}>Start assessment</Button></Card>
      {['interest', 'personality'].includes(a.type) && <Disclaimer />}</Page>)}</Async>;
}

function Runner({ id, attempt }) {
  const store = `attempt_${attempt.attempt_id}`;
  const [answers, setAnswers] = useState(() => { try { return JSON.parse(localStorage.getItem(store)) ?? {}; } catch { return {}; } });
  const [i, setI] = useState(0);
  const [deadline] = useState(() => Date.now() + attempt.seconds_left * 1000);
  const [left, setLeft] = useState(attempt.seconds_left);
  const [failed, setFailed] = useState(false);
  const sent = useRef(false);
  const latest = useRef(answers); latest.current = answers;
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  useEffect(() => localStorage.setItem(store, JSON.stringify(answers)), [answers, store]);

  const submit = useCallback(async () => {
    if (sent.current) return;
    sent.current = true;
    const r = await run(() => api.post(`/assessments/${id}/submit`, { attempt_id: attempt.attempt_id, answers: Object.entries(latest.current).map(([q, s]) => ({ question_id: Number(q), selected_option: s })) }));
    if (r) { localStorage.removeItem(store); navigate(`/app/assessments/results/${r.result_id}`, { replace: true }); } else { sent.current = false; setFailed(true); }
  }, [attempt.attempt_id, id, navigate, run, store]);
  useEffect(() => {
    const t = setInterval(() => { const s = Math.max(0, Math.round((deadline - Date.now()) / 1000)); setLeft(s); if (s === 0) { clearInterval(t); submit(); } }, 500);
    return () => clearInterval(t);
  }, [deadline, submit]);

  const qs = attempt.questions, q = qs[i], done = Object.keys(answers).length;
  const finish = async () => { if (done === qs.length || (await confirm({ title: 'Submit now?', text: `${qs.length - done} questions are unanswered.`, action: 'Submit' }))) submit(); };
  return (
    <Page title={attempt.title} actions={<span className={`tag !px-4 !py-2 !text-base tabular-nums ${left < 60 ? '!bg-red-600 !text-white' : ''}`} role="timer" aria-label="Time left"><Clock size={17} />{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}>
      <Bar value={Math.round((done / qs.length) * 100)} label="Questions answered" />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_17rem]">
        <Card><p className="muted text-sm font-semibold">Question {i + 1} of {qs.length}, {q.category}</p>
          <fieldset className="mt-3"><legend className="text-lg font-bold">{q.question_text}</legend><div className="mt-5 space-y-2.5">{q.options.map((o, n) => (
            <label key={`${q.id}-${n}`} className={`line flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors hover:bg-[var(--soft)] has-[:focus-visible]:outline-2 ${answers[q.id] === n ? 'soft !border-[var(--chart)] font-semibold' : ''}`}><input type="radio" name={`q${q.id}`} className="size-4 accent-[var(--chart)]" checked={answers[q.id] === n} onChange={() => setAnswers((a) => ({ ...a, [q.id]: n }))} />{o}</label>))}</div></fieldset>
          <div className="mt-6 flex justify-between"><Button disabled={i === 0} onClick={() => setI(i - 1)} startIcon={<ChevronLeft size={18} />}>Previous</Button>{i < qs.length - 1 ? <Button variant="contained" onClick={() => setI(i + 1)} endIcon={<ChevronRight size={18} />}>Next</Button> : <Button variant="contained" loading={Boolean(busy)} onClick={finish}>Submit</Button>}</div></Card>
        <Card title={`${done} of ${qs.length} answered`}><div className="grid grid-cols-8 gap-1.5 lg:grid-cols-5">{qs.map((x, n) => <button key={x.id} onClick={() => setI(n)} aria-current={n === i} aria-label={`Question ${n + 1}${answers[x.id] !== undefined ? ', answered' : ''}`} className={`line grid aspect-square place-items-center rounded-lg border text-sm font-bold ${answers[x.id] !== undefined ? 'brand-gradient text-white' : ''} ${n === i ? 'ring-2 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--surface)]' : ''}`}>{n + 1}</button>)}</div>
          <div className="mt-4"><Button fullWidth variant="outlined" loading={Boolean(busy)} onClick={failed ? submit : finish}>{failed ? 'Try submitting again' : 'Submit assessment'}</Button></div></Card>
      </div>
    </Page>
  );
}
