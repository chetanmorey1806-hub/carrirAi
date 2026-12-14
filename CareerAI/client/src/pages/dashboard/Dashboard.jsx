import { Link } from 'react-router-dom';
import { Button } from '@mui/material';
import { Bookmark, Briefcase, ClipboardCheck, Compass, FileText, Lightbulb, Map, Mic, Target } from 'lucide-react';
import { useFetch } from '../../hooks/useApi.js';
import { Async, Bar, Card, Empty, Note, Page, Ring, Tags, TextLink } from '../../components/common/ui.jsx';
import { ScoreBars, SkillCompare, Trend } from '../../components/common/charts.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { date, dateTime, fillDays, LEVEL } from '../../utils/format.js';

const Go = ({ to, children }) => <Button component={Link} to={to} variant="outlined" size="small">{children}</Button>;

export default function Dashboard() {
  const state = useFetch('/dashboard');
  const { user } = useAuth();
  return (
    <Page title={`Hello, ${user.full_name.split(' ')[0]}`} subtitle="Here is where your plan stands today.">
      <Async state={state} rows={6}>{(d) => {
        const c = d.profile.completion, topics = d.learning.reduce((s, x) => s + Number(x.topics), 0), tests = d.assessments.length;
        return <>
          {!user.email_verified && <Note>Your email address is not verified yet. Look for the link in your inbox.</Note>}
          {!d.ai.available && <Note>AI features are currently off, so roadmaps, interviews, project ideas and chat are unavailable. Career matching, skill gaps and resume checks still work.</Note>}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="flex items-center gap-5"><Ring value={c.percent} caption="complete" /><div className="min-w-0"><h2 className="font-bold">Your profile</h2><p className="muted my-1 text-sm">{c.missing.length ? `Next: ${c.missing.slice(0, 2).join(', ').toLowerCase()}` : 'Everything we need is here.'}</p><TextLink to="/app/profile">{c.missing.length ? 'Complete profile' : 'View profile'}</TextLink></div></Card>
            <Card title="Assessments" action={<TextLink to="/app/assessments">{tests ? 'View all' : 'Start'}</TextLink>}><p className="text-3xl font-extrabold">{tests}<span className="muted text-base font-semibold"> of 4 types done</span></p><div className="mt-3"><Bar value={tests * 25} label="Assessment types completed" /></div></Card>
            <Card title="Resume" action={<TextLink to="/app/resume">Open</TextLink>}>{d.resume ? <div className="flex items-center gap-4"><Ring value={d.resume.score} size={72} caption="Resume score" /><div className="min-w-0 text-sm"><p className="truncate font-semibold">{d.resume.original_name}</p><p className="muted">Checked {date(d.resume.analyzed_at)}</p></div></div> : <p className="muted text-sm">Upload a resume to get a checklist score and suggested edits.</p>}</Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Best career matches" action={d.careers.length > 0 && <TextLink to="/app/careers">See why</TextLink>}>{d.careers.length ? <><ScoreBars label="Match score" data={d.careers.map((x) => ({ name: x.title, value: x.match_score }))} /><p className="muted mt-2 text-xs">Indicative scores based on your profile, not a prediction of employment.</p></> : <Empty icon={Compass} title="No recommendations yet" text="Add skills and interests, then let the advisor rank careers for you." action={<Go to="/app/careers">Find my matches</Go>} />}</Card>
            <Card title={d.skill_gap ? `Skill gap: ${d.skill_gap.career}` : 'Skill gap'} action={d.skill_gap && <TextLink to={`/app/skill-gap?career=${d.skill_gap.career_id}`}>{d.skill_gap.readiness}% ready</TextLink>}>{d.skill_gap ? <SkillCompare rows={d.skill_gap.rows.slice(0, 6)} /> : <Empty icon={Target} title="Pick a target career" text="Compare your skills with what the role needs." action={<Go to="/app/skill-gap">Analyse my skills</Go>} />}</Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Learning roadmaps" action={d.roadmaps.length > 0 && <TextLink to="/app/roadmaps">View all</TextLink>}>{d.roadmaps.length ? <ul className="space-y-4">{d.roadmaps.map((r) => <li key={r.id}><Link to={`/app/roadmaps/${r.id}`} className="font-semibold hover:underline">{r.title}</Link><p className="muted mb-1.5 text-xs">{r.completed} of {r.total} topics</p><Bar value={r.percent} label={r.title} /></li>)}</ul> : <Empty icon={Map} title="No roadmap yet" action={<Go to="/app/roadmaps">Create one</Go>} />}</Card>
            <Card title="Topics completed, last 14 days" className="lg:col-span-2">{topics ? <Trend label="Topics completed" data={fillDays(d.learning, 'topics', 14)} /> : <Empty icon={Map} title="No topics completed recently" text="Tick off topics in a roadmap and your activity will appear here." />}</Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Interview practice" action={<TextLink to="/app/interviews">Practise</TextLink>}>{d.interviews.length > 1 ? <Trend label="Interview score" max={100} height={170} data={d.interviews.map((x) => ({ name: date(x.completed_at).replace(/ \d{4}$/, ''), value: x.overall_score }))} /> : d.interviews.length ? <div className="flex items-center gap-4"><Ring value={d.interviews[0].overall_score} size={72} /><p className="text-sm">{d.interviews[0].career_role}</p></div> : <Empty icon={Mic} title="No interviews finished yet" />}</Card>
            <Card title="Your skills" action={<TextLink to="/app/profile">Edit</TextLink>}>{d.profile.skills.length ? <div className="space-y-3">{[3, 2, 1].map((l) => { const s = d.profile.skills.filter((x) => x.level === l); return s.length > 0 && <div key={l}><p className="muted mb-1 text-xs font-semibold">{LEVEL[l]}</p><Tags items={s.slice(0, 10).map((x) => x.name)} /></div>; })}</div> : <Empty title="No skills added" action={<Go to="/app/profile">Add skills</Go>} />}</Card>
            <Card title="Saved careers">{d.saved_careers.length ? <ul className="space-y-2">{d.saved_careers.map((x) => <li key={x.id}><Link to={`/app/careers/${x.id}`} className="font-semibold hover:underline">{x.title}</Link><span className="muted text-sm"> {x.industry}</span></li>)}</ul> : <Empty icon={Bookmark} title="Nothing saved" text="Bookmark careers you want to come back to." />}</Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Jobs that use your skills" action={<TextLink to="/app/jobs">Browse</TextLink>}>{d.jobs.length ? <ul className="space-y-3">{d.jobs.map((j) => <li key={j.id}><Link to={`/app/jobs/${j.id}`} className="font-semibold hover:underline">{j.title}</Link><p className="muted text-sm">{j.company}, {j.location}</p></li>)}</ul> : <Empty icon={Briefcase} title="No matching listings right now" />}</Card>
            <Card title="Recent activity">{d.activity.length ? <ul className="space-y-2.5 text-sm">{d.activity.map((a) => <li key={a.id} className="flex justify-between gap-3"><span className="min-w-0">{a.description}</span><span className="muted shrink-0 text-xs">{dateTime(a.created_at)}</span></li>)}</ul> : <Empty icon={ClipboardCheck} title="No activity yet" />}</Card>
            <Card title="Today's learning tip"><Lightbulb className="accent mb-2" /><p>{d.tip}</p>{!d.resume && <p className="mt-4"><Button component={Link} to="/app/resume" startIcon={<FileText size={16} />} size="small">Check my resume</Button></p>}</Card>
          </div>
        </>;
      }}</Async>
    </Page>
  );
}
