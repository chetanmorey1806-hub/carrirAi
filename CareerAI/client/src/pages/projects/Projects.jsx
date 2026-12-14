import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Dialog, DialogContent, DialogTitle, IconButton, Slider, Tab, Tabs } from '@mui/material';
import { Bookmark, FolderKanban, Trash2, X } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { AiButton, Async, Bar, Bullets, Card, Empty, Page, Section, Tags } from '../../components/common/ui.jsx';
import Field from '../../components/forms/Field.jsx';
import { api } from '../../services/api.js';
import { label, opts } from '../../utils/format.js';

export default function Projects() {
  const state = useFetch('/projects');
  const [tab, setTab] = useState('ideas');
  const [openId, setOpenId] = useState(null);
  const { control, handleSubmit, setError } = useForm({ defaultValues: { goal: '', difficulty: '', category: '' } });
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const track = (p, body) => run(async () => { const r = await api.put(`/projects/${p.id}`, body); state.setData((d) => d.map((x) => (x.id === p.id ? r : x))); }, { key: p.id });
  return (
    <Page title="Project ideas" subtitle="Portfolio projects chosen for your skills and goal.">
      <Card><form noValidate onSubmit={handleSubmit(async (v) => { const r = await run(() => api.post('/projects/generate', v), { key: 'gen', success: 'New ideas added', setError }); if (r) { state.setData(r); setTab('ideas'); } })} className="grid items-start gap-4 md:grid-cols-[2fr_1fr_1fr_auto]"><Field control={control} name="goal" label="Career goal or topic" required rules={{ minLength: { value: 2, message: 'Enter a goal' } }} /><Field control={control} name="difficulty" label="Difficulty" type="select" options={opts('beginner', 'intermediate', 'advanced')} /><Field control={control} name="category" label="Type" type="select" options={opts('Real-world', 'AI', 'Full stack', 'Data analytics')} /><AiButton type="submit" busy={busy === 'gen'}>Suggest</AiButton></form></Card>
      <Tabs value={tab} onChange={(_, v) => setTab(v)}><Tab value="ideas" label="All ideas" /><Tab value="saved" label="My projects" /></Tabs>
      <Async state={state}>{(all) => {
        const list = tab === 'saved' ? all.filter((p) => p.status) : all, open = all.find((p) => p.id === openId);
        return <>{list.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((p) => <Card key={p.id} className="flex flex-col"><div className="flex gap-1.5"><span className="tag">{label(p.difficulty)}</span><span className="tag tag-plain">{p.category}</span></div><h2 className="mt-3 font-bold">{p.name}</h2><p className="muted mt-1 line-clamp-3 flex-1 text-sm">{p.description}</p>{p.status && p.status !== 'saved' && <div className="mt-3"><Bar value={p.progress} label={p.name} /><p className="muted mt-1 text-xs">{label(p.status)}, {p.progress}%</p></div>}<div className="mt-4 flex items-center gap-1"><Button size="small" variant="outlined" onClick={() => setOpenId(p.id)}>View plan</Button>{!p.status && <Button size="small" startIcon={<Bookmark size={15} />} disabled={busy === p.id} onClick={() => track(p, { status: 'saved' })}>Save</Button>}<span className="flex-1" /><IconButton aria-label={`Delete ${p.name}`} onClick={async () => (await confirm({ title: 'Delete this project idea?', text: p.name })) && run(async () => { await api.delete(`/projects/${p.id}`); await state.reload(); })}><Trash2 size={16} /></IconButton></div></Card>)}</div> : <div className="card"><Empty icon={FolderKanban} title={tab === 'saved' ? 'No saved projects' : 'No project ideas yet'} text={tab === 'saved' ? 'Save an idea to track your progress on it.' : 'Enter a goal above to get ideas that fit you.'} /></div>}
          {open && <Dialog open onClose={() => setOpenId(null)} fullWidth maxWidth="md"><DialogTitle sx={{ pr: 7, fontWeight: 800 }}>{open.name}<IconButton aria-label="Close" onClick={() => setOpenId(null)} sx={{ position: 'absolute', right: 12, top: 12 }}><X size={18} /></IconButton></DialogTitle><DialogContent><p>{open.description}</p>
            <div className="line my-5 rounded-xl border p-4"><h3 className="mb-2 text-sm font-bold">Track your progress</h3><div className="flex flex-wrap gap-2">{['saved', 'in_progress', 'completed'].map((s) => <Button key={s} size="small" variant={open.status === s ? 'contained' : 'outlined'} disabled={busy === open.id} onClick={() => track(open, { status: s, progress: s === 'in_progress' ? open.progress % 100 : 0 })}>{label(s)}</Button>)}{open.status && <Button size="small" color="error" onClick={() => track(open, { status: null })}>Remove from my projects</Button>}</div>{open.status === 'in_progress' && <div className="px-2 pt-3"><Slider key={open.progress} defaultValue={open.progress} step={5} max={95} valueLabelDisplay="auto" aria-label="Project progress" onChangeCommitted={(_, v) => track(open, { status: 'in_progress', progress: v })} /></div>}</div>
            <div className="grid gap-6 md:grid-cols-2"><Section title="Technology"><Tags items={open.details.technology_stack} /></Section><Section title="Main features"><Bullets items={open.details.main_features} /></Section><Section title="Steps"><ol className="list-decimal space-y-1 pl-5 text-sm">{open.details.development_steps.map((s, i) => <li key={i}>{s}</li>)}</ol></Section><Section title="What you will learn"><Bullets items={open.details.learning_outcomes} /></Section>{open.details.database_structure.length > 0 && <Section title="Database"><ul className="space-y-2 text-sm">{open.details.database_structure.map((t) => <li key={t.table}><strong>{t.table}</strong><span className="muted block break-words">{t.columns.join(', ')}</span></li>)}</ul></Section>}</div></DialogContent></Dialog>}</>;
      }}</Async>
    </Page>
  );
}
