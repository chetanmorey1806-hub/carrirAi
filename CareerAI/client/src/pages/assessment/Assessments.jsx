import { Link, useParams } from 'react-router-dom';
import { Button } from '@mui/material';
import { Check, ClipboardCheck, Clock, X } from 'lucide-react';
import { useFetch } from '../../hooks/useApi.js';
import { Async, Bullets, Card, Empty, Note, Page, Ring } from '../../components/common/ui.jsx';
import { ScoreBars } from '../../components/common/charts.jsx';
import { date, label } from '../../utils/format.js';

export const Disclaimer = () => <Note>Interest and work-style results are self-reflection tools. They are not clinical or scientifically validated diagnoses, and they never rule out a career.</Note>;
export default function Assessments() {
  const list = useFetch('/assessments');
  const results = useFetch('/assessments/results');
  return (
    <Page title="Assessments" subtitle="Your results feed directly into career matching. You can retake any of them.">
      <Async state={list}>{(d) => d.length ? <div className="grid gap-4 md:grid-cols-2">{d.map((a) => (
        <Card key={a.id} className="flex flex-col"><div className="flex-1"><span className="tag">{label(a.type)}</span><h2 className="mt-3 text-lg font-bold">{a.title}</h2><p className="muted mt-1 text-sm">{a.description}</p></div>
          <div className="mt-4 flex items-center justify-between gap-3"><span className="muted flex items-center gap-1.5 text-sm"><Clock size={15} />{a.question_count} questions, {a.duration_minutes} min</span><Button component={Link} to={`/app/assessments/${a.id}`} variant={a.attempts && !a.active_attempt ? 'outlined' : 'contained'}>{a.active_attempt ? 'Resume' : a.attempts ? 'Retake' : 'Start'}</Button></div></Card>))}</div> : <div className="card"><Empty icon={ClipboardCheck} title="No assessments are available yet" /></div>}</Async>
      <Disclaimer />
      <Card title="History"><Async state={results} rows={1}>{(r) => r.length ? <ul className="divide-y divide-[var(--line)]">{r.map((x) => <li key={x.id}><Link to={`/app/assessments/results/${x.id}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-[var(--soft)]"><span><span className="font-semibold">{x.title}</span><span className="muted block text-sm">{date(x.completed_at)}</span></span><span className="font-bold">{x.score === null ? 'View profile' : `${Math.round(x.score)}%`}</span></Link></li>)}</ul> : <Empty title="No results yet" text="Finish an assessment and your results will be kept here." />}</Async></Card>
    </Page>
  );
}
export function Result() {
  const { id } = useParams();
  const state = useFetch(`/assessments/results/${id}`);
  return <Async state={state}>{(r) => (
    <Page title={r.title} subtitle={`Completed ${date(r.completed_at)}`} actions={<><Button component={Link} to={`/app/assessments/${r.assessment_id}`} variant="outlined">Retake</Button><Button component={Link} to="/app/careers" variant="contained">See career matches</Button></>}>
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        {r.score !== null && <Card className="flex flex-col items-center justify-center text-center"><Ring value={Math.round(r.score)} size={130} caption="percent" /><p className="mt-3 font-semibold">{r.correct_count} of {r.total_questions} correct</p></Card>}
        <Card title="By category" className={r.score === null ? 'lg:col-span-2' : ''}><ScoreBars label="Score" data={Object.entries(r.category_scores).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)} /></Card>
      </div>
      <Card title="What to do next"><Bullets items={r.suggestions} /></Card>
      {r.score === null && <Disclaimer />}
      {r.review.length > 0 && <Card title="Answer review"><ol className="space-y-6">{r.review.map((q, i) => (
        <li key={q.id}><p className="font-semibold">{i + 1}. {q.question_text}</p><ul className="mt-2 space-y-1 text-sm">{q.options.map((o, n) => <li key={n} className={`flex items-center gap-2 rounded-lg px-3 py-1.5 ${n === q.correct_option ? 'soft font-semibold' : ''}`}>{n === q.correct_option ? <Check size={16} aria-label="Correct answer" /> : n === q.selected_option ? <X size={16} className="text-red-500" aria-label="Your answer" /> : <span className="w-4" />}{o}{n === q.selected_option && <span className="muted text-xs font-normal">(your answer)</span>}</li>)}</ul>{q.selected_option === null && <p className="muted mt-1 text-sm">Not answered.</p>}{q.explanation && <p className="muted mt-1 text-sm">{q.explanation}</p>}</li>))}</ol></Card>}
    </Page>)}</Async>;
}
