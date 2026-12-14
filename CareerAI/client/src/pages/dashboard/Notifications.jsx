import { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Button, IconButton } from '@mui/material';
import { Bell, Trash2 } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { Async, Empty, Page, Pager } from '../../components/common/ui.jsx';
import { api } from '../../services/api.js';
import { dateTime } from '../../utils/format.js';

export default function Notifications() {
  const [page, setPage] = useState(1);
  const state = useFetch('/notifications', { page });
  const { setUnread } = useOutletContext();
  const { run } = useAction();
  const navigate = useNavigate();
  const open = async (n) => { if (!n.read_at) { await api.put(`/notifications/${n.id}/read`).catch(() => {}); state.reload(); setUnread((u) => Math.max(0, u - 1)); } if (n.link) navigate(n.link); };
  return (
    <Page title="Notifications" actions={state.data?.unread > 0 && <Button variant="outlined" onClick={() => run(async () => { await api.put('/notifications/read-all'); setUnread(0); await state.reload(); })}>Mark all as read</Button>}>
      <Async state={state}>{(d) => d.items.length ? <><ul className="card divide-y divide-[var(--line)] overflow-hidden">{d.items.map((n) => (
        <li key={n.id} className="flex items-start gap-2 p-2 pl-0"><button onClick={() => open(n)} className="flex min-w-0 flex-1 gap-3 rounded-xl p-3 text-left hover:bg-[var(--soft)]"><span className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? '' : 'brand-gradient'}`} /><span className="min-w-0"><span className={n.read_at ? 'font-medium' : 'font-bold'}>{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span><span className="muted block text-sm">{n.message}</span><span className="muted text-xs">{dateTime(n.created_at)}</span></span></button>
          <IconButton aria-label={`Delete ${n.title}`} onClick={() => run(async () => { await api.delete(`/notifications/${n.id}`); await state.reload(); })}><Trash2 size={17} /></IconButton></li>))}</ul><Pager data={d} onChange={setPage} /></> : <div className="card"><Empty icon={Bell} title="You are all caught up" text="Results, reminders and announcements will appear here." /></div>}</Async>
    </Page>
  );
}
