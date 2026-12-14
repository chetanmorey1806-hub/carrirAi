import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { Download } from 'lucide-react';
import { useAction, useDebounced, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { Async, Card, Page } from '../../components/common/ui.jsx';
import DataTable, { FilterBox, SearchBox } from '../../components/common/DataTable.jsx';
import Field from '../../components/forms/Field.jsx';
import { api } from '../../services/api.js';
import { downloadFile } from '../../utils/download.js';
import { date, label, opts, ROLE } from '../../utils/format.js';

const ROLES = opts(...Object.entries(ROLE));
export default function AdminUsers({ role }) {
  const [f, setF] = useState({ search: '', role: role ?? '', is_active: '' });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const q = useDebounced(f);
  const state = useFetch('/admin/users', { ...q, page });
  const { user: me } = useAuth();
  const confirm = useConfirm();
  const { run } = useAction();
  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v })); setPage(1); };
  return <Page title={role ? 'Students' : 'Users'} subtitle="Private content such as chats, resumes and interview answers is not visible to administrators." actions={!role && <Button variant="outlined" startIcon={<Download size={16} />} onClick={() => run(() => downloadFile('/admin/reports/users', 'users.csv', { format: 'csv' }))}>Export all</Button>}>
    <Card><div className="mb-4 grid gap-3 sm:grid-cols-3"><SearchBox label="Name or email" value={f.search} onChange={set('search')} />{!role && <FilterBox label="Role" value={f.role} onChange={set('role')} options={ROLES} />}<FilterBox label="Status" value={f.is_active} onChange={set('is_active')} options={[{ value: '1', label: 'Active' }, { value: '0', label: 'Deactivated' }]} /></div>
      <Async state={state}>{(d) => <DataTable data={d} nameOf={(u) => u.full_name} onPage={setPage} onEdit={setEditing} columns={[['full_name', 'Name'], ['email', 'Email'], ['role', 'Role', (v) => ROLE[v]], ['is_active', 'Active', 'bool'], ['last_active_at', 'Last active', 'date'], ['created_at', 'Joined', 'date']]}
        onDelete={async (u) => (await confirm({ title: 'Delete this user?', text: `${u.full_name} (${u.email}) and all of their data will be permanently removed.` })) && run(async () => { await api.delete(`/admin/users/${u.id}`); await state.reload(); }, { success: 'User deleted' })} />}</Async></Card>
    {editing && <UserDialog user={editing} self={editing.id === me.id} onClose={() => setEditing(null)} onSaved={state.reload} />}</Page>;
}
function UserDialog({ user, self, onClose, onSaved }) {
  const details = useFetch(`/admin/users/${user.id}`);
  const { control, handleSubmit, setError } = useForm({ defaultValues: { full_name: user.full_name, role: user.role, is_active: Boolean(user.is_active) } });
  const { busy, run } = useAction();
  return <Dialog open onClose={onClose} fullWidth maxWidth="sm"><form noValidate onSubmit={handleSubmit(async (v) => { if (await run(async () => { await api.put(`/admin/users/${user.id}`, v); await onSaved(); }, { success: 'User updated', setError })) onClose(); })}><DialogTitle sx={{ fontWeight: 800 }}>{user.email}</DialogTitle><DialogContent>
    <Async state={details} rows={1}>{(d) => <dl className="mb-5 grid grid-cols-2 gap-y-1.5 text-sm">{[['Joined', date(d.created_at)], ['Email verified', d.email_verified_at ? date(d.email_verified_at) : 'No'], ['Location', [d.city, d.country].filter(Boolean).join(', ') || '-'], ['Education', label(d.education_level)], ['Institution', d.institution ?? '-'], ['Assessments', d.assessments], ['Roadmaps', d.roadmaps], ['Resumes', d.resumes], ['Interviews', d.interviews], ['AI requests', d.ai_requests]].map(([k, v]) => <div key={k} className="contents"><dt className="muted">{k}</dt><dd>{v}</dd></div>)}</dl>}</Async>
    {self ? <p className="muted text-sm">This is your own account. Change it from your profile page.</p> : <div className="grid gap-4"><Field control={control} name="full_name" label="Full name" required /><Field control={control} name="role" label="Role" type="select" required options={ROLES} helper="Saving signs this user out on all devices" /><Field control={control} name="is_active" label="Account active" type="switch" /></div>}
  </DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={onClose}>Close</Button>{!self && <Button type="submit" variant="contained" loading={Boolean(busy)}>Save</Button>}</DialogActions></form></Dialog>;
}
