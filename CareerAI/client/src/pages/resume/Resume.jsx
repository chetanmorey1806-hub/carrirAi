import { useState } from 'react';
import { Autocomplete, Button, IconButton, TextField } from '@mui/material';
import { CircleAlert, CircleCheck, Download, FileText, Trash2, Upload } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { AiButton, Async, Bullets, Card, Empty, Note, Page, Ring, Section, Tags } from '../../components/common/ui.jsx';
import { api } from '../../services/api.js';
import { downloadFile } from '../../utils/download.js';
import { date } from '../../utils/format.js';

export default function Resume() {
  const state = useFetch('/resumes');
  const { data: careers } = useFetch('/career/categories');
  const [chosen, setChosen] = useState(null);
  const [target, setTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [drag, setDrag] = useState(false);
  const { busy, run } = useAction();
  const confirm = useConfirm();
  const analyse = (id) => run(async () => { const { notice: n, ...r } = await api.post('/resumes/analyze', { resume_id: id, target_career_id: target?.id ?? null }); setNotice(n); state.setData((d) => d.map((x) => (x.id === id ? r : x))); }, { key: 'analyse' });
  const upload = async (file) => {
    if (!file) return;
    const f = new FormData(); f.append('resume', file);
    const r = await run(() => api.post('/resumes/upload', f), { key: 'upload', success: 'Resume uploaded' });
    if (r) { state.setData((d) => [r, ...(d ?? [])]); setChosen(r.id); await analyse(r.id); }
  };
  return (
    <Page title="Resume review" subtitle="Get a checklist score, see which skills are picked up, and learn what to fix." actions={<Button variant="outlined" startIcon={<Download size={17} />} loading={busy === 'tpl'} onClick={() => run(() => downloadFile('/resumes/template', 'resume-template.docx'), { key: 'tpl' })}>Get template from my profile</Button>}>
      <div className="grid gap-4 lg:grid-cols-2">
        <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); if (!busy) upload(e.dataTransfer.files[0]); }} className={`card flex cursor-pointer flex-col items-center justify-center !border-2 !border-dashed p-8 text-center focus-within:!border-[var(--chart)] ${drag ? 'soft' : ''}`}>
          <Upload className="accent" /><span className="mt-3 font-bold">{busy === 'upload' ? 'Uploading' : busy === 'analyse' ? 'Analysing' : 'Choose a file or drop it here'}</span><span className="muted mt-1 text-sm">PDF or DOCX, up to 5 MB. Only you can open your files.</span><input type="file" className="sr-only" accept=".pdf,.docx" disabled={Boolean(busy)} onChange={(e) => { upload(e.target.files[0]); e.target.value = ''; }} /></label>
        <Card title="Target role (optional)"><Autocomplete options={careers ?? []} getOptionLabel={(c) => c.title} getOptionKey={(c) => c.id} value={target} onChange={(_, v) => setTarget(v)} renderInput={(p) => <TextField {...p} label="Compare against a career" />} /><p className="muted mt-3 text-sm">Leave empty to compare with the role your resume fits best. When AI is on, resume text is sent to Google Gemini with email addresses and phone numbers removed.</p></Card>
      </div>
      {notice && <Note>{notice}</Note>}
      <Async state={state}>{(list) => {
        const r = list.find((x) => x.id === chosen) ?? list[0];
        return r ? <div className="grid items-start gap-4 lg:grid-cols-[17rem_1fr]">
          <Card title="History"><ul className="space-y-1">{list.map((x) => <li key={x.id}><button onClick={() => { setChosen(x.id); setNotice(null); }} aria-current={x.id === r.id} className={`w-full rounded-xl px-3 py-2 text-left text-sm ${x.id === r.id ? 'soft' : 'hover:bg-[var(--soft)]'}`}><span className="block truncate font-semibold">{x.original_name}</span><span className="muted">{date(x.created_at)}{x.score !== null ? `, score ${x.score}` : ''}</span></button></li>)}</ul></Card>
          <div className="min-w-0 space-y-4">
            <Card><div className="flex flex-wrap items-center gap-4">{r.score !== null && <Ring value={r.score} caption="checklist" />}<div className="min-w-0 flex-1 basis-44"><h2 className="truncate text-lg font-bold">{r.original_name}</h2><p className="muted text-sm">{r.analysis ? `Compared with ${r.analysis.target ?? 'no specific role'}` : 'Not analysed yet'}</p></div><AiButton busy={busy === 'analyse'} onClick={() => analyse(r.id)}>{r.analysis ? 'Analyse again' : 'Analyse'}</AiButton><IconButton aria-label="Download resume" onClick={() => run(() => downloadFile(`/resumes/${r.id}/file`, r.original_name), { key: 'file' })}><Download size={18} /></IconButton><IconButton aria-label="Delete resume" onClick={async () => (await confirm({ title: 'Delete this resume?', text: 'The file and its analysis will be permanently removed.' })) && run(async () => { await api.delete(`/resumes/${r.id}`); setChosen(null); await state.reload(); }, { success: 'Resume deleted' })}><Trash2 size={18} /></IconButton></div></Card>
            {r.analysis && <Analysis a={r.analysis} />}
          </div></div> : <div className="card"><Empty icon={FileText} title="No resumes yet" text="Upload one above, or start from the template filled with your profile details." /></div>;
      }}</Async>
    </Page>
  );
}
const Analysis = ({ a }) => <>
  <Card title="Formatting and content checklist"><ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">{a.checklist.map((c) => <li key={c.label} className="flex gap-2.5 text-sm">{c.passed ? <CircleCheck size={18} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Passed" /> : <CircleAlert size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" aria-label="Needs work" />}<span><strong>{c.label}</strong> <span className="muted">({c.points} points)</span>{c.tip && <span className="muted block">{c.tip}</span>}</span></li>)}</ul><p className="muted mt-4 text-xs">This is our own checklist for layouts that applicant tracking systems can usually read. Employers use different systems, so no score guarantees selection.</p></Card>
  {a.ai && <Card title="Review"><p>{a.ai.summary}</p><div className="mt-5 grid gap-6 md:grid-cols-2"><Section title="Strengths"><Bullets items={a.ai.strengths} /></Section><Section title="What to improve"><ul className="space-y-2 text-sm">{a.ai.improvements.map((x, i) => <li key={i}><strong>{x.issue}</strong><span className="block">{x.suggestion}</span></li>)}</ul></Section><Section title="Experience"><p className="text-sm">{a.ai.experience_analysis}</p></Section><Section title="Education"><p className="text-sm">{a.ai.education_analysis}</p></Section></div></Card>}
  <div className="grid gap-4 md:grid-cols-2"><Card title="Skills found"><Tags items={a.detected_skills} empty="No known skills were found in the text." /></Card><Card title={a.target ? `Missing for ${a.target}` : 'Missing skills'}><Tags plain items={[...new Set([...a.missing_skills, ...(a.ai?.missing_skills ?? [])])]} empty="Nothing obvious is missing." /><p className="muted mt-3 text-xs">Only add skills you really have.</p></Card></div>
  {a.job_roles.length > 0 && <Card title="Roles that could suit this resume"><ul className="space-y-2 text-sm">{a.job_roles.map((j) => <li key={j.role}><strong>{j.role}.</strong> {j.reason}</li>)}</ul></Card>}
</>;
