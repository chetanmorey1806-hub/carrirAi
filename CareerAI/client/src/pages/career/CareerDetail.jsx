import { Link, useParams } from 'react-router-dom';
import { Button } from '@mui/material';
import { useFetch } from '../../hooks/useApi.js';
import { Async, Bullets, Card, Page, Resources } from '../../components/common/ui.jsx';
import { SkillCompare } from '../../components/common/charts.jsx';
import { SaveCareer } from './Careers.jsx';

export default function CareerDetail() {
  const { id } = useParams();
  const state = useFetch(`/career/categories/${id}`);
  return <Async state={state}>{(c) => (
    <Page title={c.title} subtitle={c.description} actions={<><SaveCareer id={c.id} saved={c.saved} onChange={(saved) => state.setData((d) => ({ ...d, saved }))} /><Button variant="outlined" component={Link} to={`/app/interviews?role=${encodeURIComponent(c.title)}`}>Practise interview</Button><Button variant="contained" component={Link} to={`/app/roadmaps?role=${encodeURIComponent(c.title)}`}>Create roadmap</Button></>}>
      <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title={`Your skills: ${c.comparison.readiness}% ready`} action={<Link className="accent text-sm font-semibold hover:underline" to={`/app/skill-gap?career=${c.id}`}>Full analysis</Link>}>{c.comparison.rows.length ? <SkillCompare rows={c.comparison.rows} /> : <p className="muted text-sm">No skill requirements are defined yet.</p>}</Card>
        <div className="space-y-4"><Card title="Typical qualifications"><p className="text-sm">{c.qualifications || 'Varies by employer.'}</p></Card><Card title="Where it can lead"><Bullets items={(c.opportunities ?? '').split(',').map((s) => s.trim()).filter(Boolean)} /></Card><Card title="Learning resources"><Resources items={c.resources} /></Card></div>
      </div>
    </Page>)}</Async>;
}
