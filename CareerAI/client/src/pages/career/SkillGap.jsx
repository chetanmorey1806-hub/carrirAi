import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Autocomplete, Button, TextField } from '@mui/material';
import { Target } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { AiButton, Async, Bullets, Card, Empty, Note, Page, Resources, Ring, Section, Tags } from '../../components/common/ui.jsx';
import { SkillCompare, Trend } from '../../components/common/charts.jsx';
import { api } from '../../services/api.js';
import { date, LEVEL } from '../../utils/format.js';

export default function SkillGap() {
  const [params, setParams] = useSearchParams();
  const careers = useFetch('/career/categories');
  const history = useFetch('/skills/analyses');
  const [notice, setNotice] = useState(null);
  const { busy, run } = useAction();
  const id = Number(params.get('career')) || history.data?.[0]?.career_id || null;
  const analyses = (history.data ?? []).filter((a) => a.career_id === id);
  const a = analyses[0];
  const analyse = () => run(async () => { const r = await api.post('/skills/analyze', { career_id: id }); setNotice(r.notice); await history.reload(); }, { success: 'Analysis ready' });
  return (
    <Page title="Skill gap" subtitle="Compare your current skills with what a career needs. Update your skills and run it again to see progress.">
      <Card><div className="flex flex-col gap-3 sm:flex-row"><Autocomplete className="flex-1" options={careers.data ?? []} getOptionLabel={(c) => c.title} getOptionKey={(c) => c.id} isOptionEqualToValue={(x, y) => x.id === y.id} value={careers.data?.find((c) => c.id === id) ?? null} onChange={(_, c) => { setNotice(null); setParams(c ? { career: c.id } : {}, { replace: true }); }} renderInput={(p) => <TextField {...p} label="Target career" />} /><AiButton busy={busy} disabled={!id} onClick={analyse}>{a ? 'Analyse again' : 'Analyse'}</AiButton></div></Card>
      {notice && <Note>{notice}</Note>}
      <Async state={history}>{() => a ? <>
        <div className="grid items-start gap-4 lg:grid-cols-[1.5fr_1fr]">
          <Card title={`Skills for ${a.career}`}><SkillCompare rows={a.result.rows} /></Card>
          <div className="space-y-4"><Card className="flex items-center gap-4"><Ring value={a.readiness} caption="ready" /><div><p className="font-bold">{a.result.strong.length} on target, {a.result.missing.length} missing</p><p className="muted text-sm">Based on the skills you listed, {date(a.created_at)}.</p></div></Card>
            {analyses.length > 1 && <Card title="Readiness over time"><Trend label="Readiness" height={150} max={100} data={[...analyses].reverse().map((x) => ({ name: date(x.created_at).replace(/ \d{4}$/, ''), value: x.readiness }))} /></Card>}
            <Card title="Work on these first">{a.result.priority.length ? <ol className="space-y-2 text-sm">{a.result.priority.map((s, i) => <li key={s.skill_id}><strong>{i + 1}. {s.name}</strong><span className="muted"> {LEVEL[s.user_level].toLowerCase()} to {LEVEL[s.required_level].toLowerCase()}</span></li>)}</ol> : <p className="text-sm">You meet every listed requirement.</p>}</Card></div>
        </div>
        {a.result.ai && <><Card title="Your development plan"><p className="mb-5">{a.result.ai.summary}</p><div className="grid gap-6 md:grid-cols-2">{a.result.ai.plan.map((p) => <Section key={p.skill} title={p.skill}><p className="muted mb-2 text-sm">{p.why}</p><Bullets items={p.practice_exercises} /></Section>)}</div></Card>
          <Card title="Projects to practise with"><div className="grid gap-6 md:grid-cols-2">{a.result.ai.suggested_projects.map((p) => <Section key={p.name} title={p.name}><p className="mb-2 text-sm">{p.description}</p><Tags plain items={p.skills_practised} /></Section>)}</div></Card></>}
        <div className="grid gap-4 md:grid-cols-2"><Card title="Recommended resources"><Resources items={a.result.resources} /></Card><Card title="Your skills by level"><div className="space-y-3">{['advanced', 'intermediate', 'beginner'].map((l) => <Section key={l} title={LEVEL[{ beginner: 1, intermediate: 2, advanced: 3 }[l]]}><Tags items={a.result.user_by_level[l]} /></Section>)}</div></Card></div>
        <div className="flex flex-wrap gap-2"><Button variant="outlined" component={Link} to="/app/profile">Update my skills</Button><Button variant="contained" component={Link} to={`/app/roadmaps?role=${encodeURIComponent(a.career)}`}>Create a roadmap</Button></div>
      </> : <div className="card"><Empty icon={Target} title={id ? 'Ready to analyse' : 'Choose a target career'} text="You will see which skills are strong, which need work, and what to tackle first." /></div>}</Async>
    </Page>
  );
}
