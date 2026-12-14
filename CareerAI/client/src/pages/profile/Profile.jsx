import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Autocomplete, Avatar, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, TextField } from '@mui/material';
import { Camera, Pencil, Plus, X } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { Async, Bar, Card, Page } from '../../components/common/ui.jsx';
import Field, { passwordRules } from '../../components/forms/Field.jsx';
import { api } from '../../services/api.js';
import { date, INDUSTRIES, INTERESTS, LEVEL, opts } from '../../utils/format.js';

const EDU = opts('school', 'high_school', 'diploma', ['bachelors', "Bachelor's degree"], ['masters', "Master's degree"], 'doctorate', 'other');
const FIELDS = ['full_name', 'phone', 'date_of_birth', 'gender', 'country', 'state', 'city', 'education_level', 'qualification', 'institution', 'graduation_year', 'experience_years', 'current_job_role', 'interests', 'hobbies', 'career_goals', 'preferred_industry', 'preferred_location', 'expected_salary'];
const pick = (p) => Object.fromEntries(FIELDS.map((f) => [f, p[f] ?? (['interests', 'hobbies'].includes(f) ? [] : '')]));

export default function Profile() {
  const state = useFetch('/profile');
  return <Page title="Your profile" subtitle="Used only to personalise your guidance. Anything marked optional can be left blank."><Async state={state}>{(p) => <Content p={p} state={state} />}</Async></Page>;
}
function Content({ p, state }) {
  const { setUser } = useAuth();
  const { busy, run } = useAction();
  const { control, handleSubmit, setError, reset, formState: { isDirty } } = useForm({ defaultValues: pick(p) });
  const save = (v) => run(async () => { const n = await api.put('/profile', v); state.setData(n); reset(pick(n)); setUser((u) => ({ ...u, full_name: n.full_name })); }, { success: 'Profile saved', setError });
  const F = (props) => <Field control={control} {...props} />;
  const grid = 'grid gap-4 sm:grid-cols-2';
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-5">
        <form onSubmit={handleSubmit(save)} className="space-y-5" noValidate>
          <Card title="About you"><div className={grid}>{F({ name: 'full_name', label: 'Full name', required: true })}<TextField label="Email" value={p.email} disabled />{F({ name: 'phone', label: 'Phone (optional)', type: 'tel' })}{F({ name: 'date_of_birth', label: 'Date of birth (optional)', type: 'date' })}{F({ name: 'gender', label: 'Gender (optional)', type: 'select', options: opts('female', 'male', ['non_binary', 'Non-binary'], 'other', 'prefer_not_to_say') })}{F({ name: 'country', label: 'Country' })}{F({ name: 'state', label: 'State' })}{F({ name: 'city', label: 'City' })}</div></Card>
          <Card title="Education and work"><div className={grid}>{F({ name: 'education_level', label: 'Education level', type: 'select', options: EDU })}{F({ name: 'qualification', label: 'Highest qualification', placeholder: 'For example BCA' })}{F({ name: 'institution', label: 'College or institution' })}{F({ name: 'graduation_year', label: 'Graduation year', type: 'number' })}{F({ name: 'experience_years', label: 'Years of experience', type: 'number' })}{F({ name: 'current_job_role', label: 'Current job role' })}</div></Card>
          <Card title="Interests and goals"><div className="space-y-4">{F({ name: 'interests', label: 'Interests', type: 'tags', options: INTERESTS })}{F({ name: 'hobbies', label: 'Hobbies', type: 'tags' })}{F({ name: 'career_goals', label: 'Career goals', multiline: true, minRows: 3 })}<div className={grid}>{F({ name: 'preferred_industry', label: 'Preferred industry', type: 'select', options: opts(...INDUSTRIES) })}{F({ name: 'preferred_location', label: 'Preferred location' })}{F({ name: 'expected_salary', label: 'Expected salary (optional)' })}</div></div></Card>
          <Button type="submit" variant="contained" size="large" loading={Boolean(busy)} disabled={!isDirty}>Save profile</Button>
        </form>
        <Skills p={p} reload={state.reload} />
        <History title="Education history" path="education" rows={p.education} reload={state.reload} heading={(e) => e.degree} detail={(e) => `${e.institution}${e.end_year ? `, ${e.start_year ? `${e.start_year}-` : ''}${e.end_year}` : ''}`}
          fields={[['degree', 'Degree or course', { required: true }], ['institution', 'Institution', { required: true }], ['field_of_study', 'Field of study'], ['start_year', 'Start year', { type: 'number' }], ['end_year', 'End year', { type: 'number' }], ['grade', 'Grade']]} />
        <History title="Experience history" path="experience" rows={p.experience} reload={state.reload} heading={(e) => e.job_title} detail={(e) => `${e.company}, ${date(e.start_date)} to ${e.end_date ? date(e.end_date) : 'present'}`}
          fields={[['job_title', 'Job title', { required: true }], ['company', 'Company', { required: true }], ['start_date', 'Start date', { type: 'date' }], ['end_date', 'End date (blank if current)', { type: 'date' }], ['description', 'What you did', { multiline: true, minRows: 3 }]]} />
      </div>
      <div className="space-y-5 lg:sticky lg:top-20"><Photo p={p} state={state} />
        <Card title="Profile completion"><p className="mb-2 text-2xl font-extrabold">{p.completion.percent}%</p><Bar value={p.completion.percent} />{p.completion.missing.length > 0 && <p className="muted mt-3 text-sm">Still to add: {p.completion.missing.join(', ').toLowerCase()}.</p>}</Card>
        <Account /></div>
    </div>
  );
}
function Photo({ p, state }) {
  const [src, setSrc] = useState(null);
  const { busy, run } = useAction();
  useEffect(() => {
    if (!p.has_photo) return undefined;
    let url, live = true;
    api.blob('/profile/photo', { v: p.photo_version }).then(({ data }) => { if (live) setSrc(url = URL.createObjectURL(data)); }).catch(() => {});
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [p.has_photo, p.photo_version]);
  const upload = (e) => { const file = e.target.files[0]; e.target.value = ''; if (!file) return; const f = new FormData(); f.append('photo', file); run(async () => { const r = await api.post('/profile/photo', f); state.setData((d) => ({ ...d, ...r })); }, { success: 'Photo updated' }); };
  return <Card className="text-center"><Avatar src={src ?? undefined} alt="" sx={{ width: 96, height: 96, mx: 'auto', mb: 2, fontSize: 36 }}>{p.full_name[0]}</Avatar><p className="font-bold">{p.full_name}</p><p className="muted mb-3 truncate text-sm">{p.email}</p><Button component="label" variant="outlined" size="small" loading={Boolean(busy)} startIcon={<Camera size={16} />}>Change photo<input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={upload} /></Button><p className="muted mt-2 text-xs">JPG or PNG, up to 3 MB</p></Card>;
}
function Skills({ p, reload }) {
  const { data: all } = useFetch('/skills');
  const [rows, setRows] = useState(p.skills);
  const { busy, run } = useAction();
  useEffect(() => setRows(p.skills), [p.skills]);
  const dirty = JSON.stringify(rows.map((r) => [r.id, r.level]).sort()) !== JSON.stringify(p.skills.map((r) => [r.id, r.level]).sort());
  const free = (all ?? []).filter((s) => !rows.some((r) => r.id === s.id));
  return (
    <Card title="Skills" action={<Button variant="contained" size="small" disabled={!dirty} loading={Boolean(busy)} onClick={() => run(async () => { await api.post('/profile/skills', { skills: rows.map((r) => ({ skill_id: r.id, level: r.level })) }); await reload(); }, { success: 'Skills saved' })}>Save skills</Button>}>
      <Autocomplete options={free} groupBy={(o) => o.category} getOptionLabel={(o) => o.name} getOptionKey={(o) => o.id} value={null} blurOnSelect clearOnBlur onChange={(_, v) => v && setRows((r) => [...r, { ...v, level: 1 }])} renderInput={(x) => <TextField {...x} label="Add a technical or soft skill" />} />
      {['technical', 'soft'].map((t) => { const list = rows.filter((r) => r.type === t); return list.length > 0 && <div key={t} className="mt-5"><h3 className="muted mb-2 text-sm font-bold">{t === 'technical' ? 'Technical skills' : 'Soft skills'}</h3><ul className="grid gap-2 sm:grid-cols-2">{list.map((s) => (
        <li key={s.id} className="line flex items-center gap-1 rounded-xl border py-1.5 pl-3 pr-1"><span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.name}</span><TextField select variant="standard" value={s.level} onChange={(e) => setRows((r) => r.map((x) => (x.id === s.id ? { ...x, level: Number(e.target.value) } : x)))} fullWidth={false} sx={{ width: 112 }} slotProps={{ htmlInput: { 'aria-label': `${s.name} level` }, input: { disableUnderline: true, sx: { fontSize: 13 } } }}>{[1, 2, 3].map((l) => <MenuItem key={l} value={l}>{LEVEL[l]}</MenuItem>)}</TextField><IconButton size="small" aria-label={`Remove ${s.name}`} onClick={() => setRows((r) => r.filter((x) => x.id !== s.id))}><X size={15} /></IconButton></li>))}</ul></div>; })}
    </Card>
  );
}
function History({ title, path, rows, reload, heading, detail, fields }) {
  const [editing, setEditing] = useState(null);
  const confirm = useConfirm();
  const { run } = useAction();
  return (
    <Card title={title} action={<Button size="small" startIcon={<Plus size={16} />} onClick={() => setEditing({})}>Add</Button>}>
      {rows.length ? <ul className="divide-y divide-[var(--line)]">{rows.map((r) => <li key={r.id} className="flex items-center gap-2 py-2.5"><div className="min-w-0 flex-1"><p className="font-semibold">{heading(r)}</p><p className="muted text-sm">{detail(r)}</p></div><IconButton aria-label={`Edit ${heading(r)}`} onClick={() => setEditing(r)}><Pencil size={16} /></IconButton><IconButton aria-label={`Delete ${heading(r)}`} onClick={async () => (await confirm({ title: 'Delete this entry?', text: heading(r) })) && run(async () => { await api.delete(`/profile/${path}/${r.id}`); await reload(); }, { success: 'Entry deleted' })}><X size={16} /></IconButton></li>)}</ul> : <p className="muted text-sm">Nothing added yet.</p>}
      {editing && <HistoryForm {...{ title, path, fields, reload }} row={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}
function HistoryForm({ title, path, fields, row, reload, onClose }) {
  const { control, handleSubmit, setError } = useForm({ defaultValues: Object.fromEntries(fields.map(([n]) => [n, row[n] ?? ''])) });
  const { busy, run } = useAction();
  const save = async (v) => { if (await run(async () => { await (row.id ? api.put(`/profile/${path}/${row.id}`, v) : api.post(`/profile/${path}`, v)); await reload(); }, { success: 'Saved', setError })) onClose(); };
  return <Dialog open onClose={onClose} fullWidth maxWidth="sm"><form onSubmit={handleSubmit(save)} noValidate><DialogTitle>{title}</DialogTitle><DialogContent><div className="grid gap-4 pt-2">{fields.map(([name, label, o]) => <Field key={name} control={control} name={name} label={label} {...o} />)}</div></DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="contained" loading={Boolean(busy)}>Save</Button></DialogActions></form></Dialog>;
}
function Account() {
  const [mode, setMode] = useState(null);
  const { accept, setUser } = useAuth();
  const { busy, run } = useAction();
  const { control, handleSubmit, setError, reset } = useForm({ defaultValues: { current_password: '', new_password: '', password: '' } });
  const close = () => { setMode(null); reset(); };
  const submit = async (v) => {
    if (mode === 'delete') { if (await run(() => api.delete('/profile', { password: v.password }), { success: 'Your account and data were deleted', setError })) setUser(null); return; }
    if (await run(async () => accept(await api.put('/auth/password', { current_password: v.current_password, password: v.new_password })), { success: 'Password changed. Other devices were signed out.', setError })) close();
  };
  return <Card title="Account"><div className="space-y-2"><Button fullWidth variant="outlined" onClick={() => setMode('password')}>Change password</Button><Button fullWidth color="error" onClick={() => setMode('delete')}>Delete account</Button></div>
    <Dialog open={Boolean(mode)} onClose={close} fullWidth maxWidth="xs"><form onSubmit={handleSubmit(submit)} noValidate><DialogTitle>{mode === 'delete' ? 'Delete your account?' : 'Change password'}</DialogTitle><DialogContent><div className="grid gap-4 pt-2">{mode === 'delete' ? <><p className="muted text-sm">This permanently removes your profile, results, roadmaps, resumes and chats. It cannot be undone.</p><Field control={control} name="password" label="Your password" type="password" required /></> : <><Field control={control} name="current_password" label="Current password" type="password" required /><Field control={control} name="new_password" label="New password" type="password" required rules={passwordRules} /></>}</div></DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={close}>Cancel</Button><Button type="submit" variant="contained" color={mode === 'delete' ? 'error' : 'primary'} loading={Boolean(busy)}>{mode === 'delete' ? 'Delete account' : 'Change password'}</Button></DialogActions></form></Dialog></Card>;
}
