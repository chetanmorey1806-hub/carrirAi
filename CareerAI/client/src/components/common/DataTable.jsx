import { IconButton, InputAdornment, MenuItem, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField } from '@mui/material';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { Empty, Pager } from './ui.jsx';
import { date, dateTime, label } from '../../utils/format.js';

const show = (v, kind) => kind === 'bool' ? <span className={`tag ${v ? '' : 'tag-plain'}`}>{v ? 'Yes' : 'No'}</span> : kind === 'date' ? date(v) : kind === 'dateTime' ? dateTime(v) : kind === 'label' ? label(v) : kind === 'count' ? (v?.length ?? 0) : typeof kind === 'function' ? kind(v) : v ?? '-';
/** columns: [key, heading, kind?]; kind is bool | date | dateTime | label | count | function */
export default function DataTable({ data, columns, onPage, onEdit, onDelete, nameOf }) {
  if (!data.items.length) return <Empty title="Nothing found" text="Try a different search or filter." />;
  return <><TableContainer><Table size="small"><TableHead><TableRow>{columns.map(([k, h]) => <TableCell key={k} sx={{ fontWeight: 700, color: 'text.secondary' }}>{h}</TableCell>)}{(onEdit || onDelete) && <TableCell align="right"><span className="sr-only">Actions</span></TableCell>}</TableRow></TableHead><TableBody>{data.items.map((r) => <TableRow key={r.id} hover>{columns.map(([k, , kind], i) => <TableCell key={k} sx={{ fontWeight: i ? 400 : 600, maxWidth: 360 }}><span className="line-clamp-2 break-words">{show(r[k], kind)}</span></TableCell>)}{(onEdit || onDelete) && <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{onEdit && <IconButton aria-label={`Edit ${nameOf(r)}`} onClick={() => onEdit(r)}><Pencil size={16} /></IconButton>}{onDelete && <IconButton aria-label={`Delete ${nameOf(r)}`} onClick={() => onDelete(r)}><Trash2 size={16} /></IconButton>}</TableCell>}</TableRow>)}</TableBody></Table></TableContainer><p className="muted mt-3 text-sm">{data.total} in total</p><Pager data={data} onChange={onPage} /></>;
}
export const SearchBox = ({ value, onChange, label: text = 'Search' }) => <TextField label={text} value={value} onChange={(e) => onChange(e.target.value)} slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> } }} />;
export const FilterBox = ({ label: text, value, onChange, options }) => <TextField select label={text} value={value ?? ''} onChange={(e) => onChange(e.target.value)}><MenuItem value="">All</MenuItem>{options.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}</TextField>;
