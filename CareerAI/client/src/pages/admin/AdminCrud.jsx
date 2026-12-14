import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Radio, TextField } from '@mui/material';
import { Download, Plus, X } from 'lucide-react';
import { useAction, useDebounced, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { Async, Card, Note, Page } from '../../components/common/ui.jsx';
import DataTable, { FilterBox, SearchBox } from '../../components/common/DataTable.jsx';
import Field from '../../components/forms/Field.jsx';
import { api } from '../../services/api.js';
import { downloadFile } from '../../utils/download.js';
import { LEVEL } from '../../utils/format.js';

/** One screen for every managed resource, driven by crudConfig.js. */
export default function AdminCrud({ config: c }) {
  const [filters, setFilters] = useState({ search: '' });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const query = useDebounced(filters);
  const params = { ...query, ...c.fixed };
  const state = useFetch(`/admin/${c.api}`, { ...params, page });
  const needs = (n) => JSON.stringify([c.fields, c.filters]).includes(n);
  const skills = useFetch(needs('skill') && c.api !== 'skills' ? '/skills' : null);
  const tests = useFetch(needs('"assessments"') ? '/admin/assessments' : null, { limit: 100 });
  const lookup = useMemo(() => ({ skills: (skills.data ?? []).map((s) => ({ value: s.id, label: s.name })), assessments: (tests.data?.items ?? []).map((a) => ({ value: a.id, label: a.title, type: a.type })) }), [skills.data, tests.data]);
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const set = (k) => (v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };
  const nameOf = (r) => r.title ?? r.name ?? r.question_text;
  const remove = async (r) => (await confirm({ title: `Delete this ${c.one}?`, text: `"${nameOf(r)}" and everything linked to it will be permanently removed.` })) && run(async () => { await api.delete(`/admin/${c.api}/${r.id}`); await state.reload(); }, { success: 'Deleted' });
  return (
    <Page title={c.title} actions={<><Button variant="outlined" startIcon={<Download size={16} />} loading={busy === 'csv'} onClick={() => run(() => downloadFile(`/admin/${c.api}/export`, `${c.title.toLowerCase()}.csv`, params), { key: 'csv' })}>Export CSV</Button><Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEditing({})}>Add {c.one}</Button></>}>
      {c.note && <Note>{c.note}</Note>}
      <Card><div className="mb-4 grid gap-3 sm:grid-cols-3"><SearchBox value={filters.search} onChange={set('search')} />{c.filters.map(([k, l, o]) => <FilterBox key={k} label={l} value={filters[k]} onChange={set(k)} options={typeof o === 'string' ? lookup[o] : o} />)}</div>
        <Async state={state}>{(d) => <DataTable data={d} columns={c.columns} onPage={setPage} onEdit={setEditing} onDelete={remove} nameOf={nameOf} />}</Async></Card>
      {editing && <Editor c={c} row={editing} lookup={lookup} onClose={() => setEditing(null)} onSaved={state.reload} />}
    </Page>
  );
}
function Editor({ c, row, lookup, onClose, onSaved }) {
  const defaults = Object.fromEntries(c.fields.map((f) => [f.name, f.type === 'switch' ? (row.id ? Boolean(row[f.name]) : f.initial) : row[f.name] ?? (row.id ? (['skillReqs', 'skillNames'].includes(f.type) ? [] : '') : f.initial ?? (['skillReqs', 'skillNames'].includes(f.type) ? [] : ''))]));
  const { control, handleSubmit, setError, watch, setValue } = useForm({ defaultValues: { ...defaults, correct_option: row.correct_option ?? null } });
  const { busy, run } = useAction();
  const v = watch();
  const submit = async (values) => { if (await run(async () => { const body = { ...values, ...c.fixed }; await (row.id ? api.put(`/admin/${c.api}/${row.id}`, body) : api.post(`/admin/${c.api}`, body)); await onSaved(); }, { success: 'Saved', setError })) onClose(); };
  const scored = !['interest', 'personality'].includes(lookup.assessments.find((a) => a.value === v.assessment_id)?.type);
  const special = {
    skillNames: (f) => <Autocomplete multiple freeSolo options={lookup.skills.map((s) => s.label)} value={v[f.name]} onChange={(_, x) => setValue(f.name, x)} renderInput={(p) => <TextField {...p} label={f.label} helperText="Pick from the list so listings match user profiles" />} />,
    options: () => <fieldset><legend className="mb-2 text-sm font-bold">Options{scored && <span className="muted font-normal">. Select the correct one.</span>}</legend><div className="space-y-2">{v.options.map((o, i) => <div key={i} className="flex items-center gap-1">{scored && <Radio checked={v.correct_option === i} onChange={() => setValue('correct_option', i)} slotProps={{ input: { 'aria-label': `Option ${i + 1} is correct` } }} />}<TextField label={`Option ${i + 1}`} value={o} onChange={(e) => setValue('options', v.options.map((x, n) => (n === i ? e.target.value : x)))} /><IconButton aria-label={`Remove option ${i + 1}`} disabled={v.options.length <= 2} onClick={() => { setValue('options', v.options.filter((_, n) => n !== i)); setValue('correct_option', v.correct_option === i ? null : v.correct_option > i ? v.correct_option - 1 : v.correct_option); }}><X size={16} /></IconButton></div>)}</div><Button size="small" disabled={v.options.length >= 8} onClick={() => setValue('options', [...v.options, ''])}>Add option</Button></fieldset>,
    skillReqs: (f) => <div><Autocomplete options={lookup.skills.filter((s) => !v[f.name].some((x) => x.skill_id === s.value))} value={null} blurOnSelect onChange={(_, s) => s && setValue(f.name, [...v[f.name], { skill_id: s.value, required_level: 2, importance: 2 }])} renderInput={(p) => <TextField {...p} label="Add a required skill" />} /><ul className="mt-3 space-y-2">{v[f.name].map((s) => { const up = (k) => (e) => setValue(f.name, v[f.name].map((x) => (x.skill_id === s.skill_id ? { ...x, [k]: Number(e.target.value) } : x))); return <li key={s.skill_id} className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[1fr_9rem_9rem_auto]"><span className="text-sm font-semibold">{lookup.skills.find((x) => x.value === s.skill_id)?.label ?? 'Inactive skill'}</span><TextField select label="Level" value={s.required_level} onChange={up('required_level')}>{[1, 2, 3].map((l) => <MenuItem key={l} value={l}>{LEVEL[l]}</MenuItem>)}</TextField><TextField select label="Importance" value={s.importance} onChange={up('importance')}>{['Useful', 'Important', 'Core'].map((l, i) => <MenuItem key={l} value={i + 1}>{l}</MenuItem>)}</TextField><IconButton aria-label="Remove skill" onClick={() => setValue(f.name, v[f.name].filter((x) => x.skill_id !== s.skill_id))}><X size={16} /></IconButton></li>; })}</ul></div>,
  };
  const check = (values) => {
    if (c.api !== 'questions') return submit(values);
    const options = values.options.map((o) => o.trim());
    if (options.some((o) => !o)) return run(() => Promise.reject(new Error('Fill in or remove empty options')));
    if (scored && values.correct_option === null) return run(() => Promise.reject(new Error('Select the correct option')));
    return submit({ ...values, options });
  };
  return <Dialog open onClose={onClose} fullWidth maxWidth="md"><form onSubmit={handleSubmit(check)} noValidate><DialogTitle sx={{ fontWeight: 800 }}>{row.id ? `Edit ${c.one}` : `Add ${c.one}`}</DialogTitle><DialogContent><div className="grid gap-4 pt-2 sm:grid-cols-2">{c.fields.map(({ wide, initial, options, ...f }) => <div key={f.name} className={wide ? 'sm:col-span-2' : ''}>{special[f.type] ? special[f.type](f) : <Field control={control} options={typeof options === 'string' ? lookup[options] : options} {...f} />}</div>)}</div></DialogContent><DialogActions sx={{ p: 2 }}><Button onClick={onClose}>Cancel</Button><Button type="submit" variant="contained" loading={Boolean(busy)}>Save</Button></DialogActions></form></Dialog>;
}
