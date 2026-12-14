import { useEffect, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import toast from 'react-hot-toast';
import { Button, IconButton, Skeleton } from '@mui/material';
import { Copy, History, MessageSquare, Plus, Send, Trash2 } from 'lucide-react';
import { useAction, useFetch } from '../../hooks/useApi.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { ErrorState } from '../../components/common/ui.jsx';
import { api } from '../../services/api.js';

const STARTERS = ['Which careers suit someone who likes design and coding?', 'How should I prepare for my first interview?', 'What should I learn after JavaScript basics?', 'How do I explain a career gap on my resume?'];
const link = { a: ({ href, children }) => <a className="accent underline" href={href} target="_blank" rel="noreferrer noopener">{children}</a> };

export default function Chat() {
  const sessions = useFetch('/chat/sessions');
  const [id, setId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showList, setShowList] = useState(false);
  const end = useRef(null);
  const view = useRef(0); // bumped when switching chats, so late replies never land in the wrong one
  const { busy, run } = useAction();
  const confirm = useConfirm();
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, busy]);

  const open = async (sid) => {
    const v = ++view.current;
    setId(sid); setMessages([]); setShowList(false); setError(null);
    if (!sid) return;
    setLoading(true);
    try { const d = await api.get(`/chat/${sid}`); if (v === view.current) setMessages(d.messages); } catch (e) { if (v === view.current) setError(e); } finally { if (v === view.current) setLoading(false); }
  };
  const send = async (value) => {
    const message = value.trim();
    if (!message || busy) return;
    const v = view.current;
    setText(''); setMessages((m) => [...m, { id: 'pending', role: 'user', content: message }]);
    const r = await run(() => api.post('/chat', { message, session_id: id }));
    if (v !== view.current) { sessions.reload(); return; }
    if (r) { setId(r.session_id); setMessages((m) => [...m.map((x) => (x.id === 'pending' ? { ...x, id: `u${r.message.id}` } : x)), r.message]); sessions.reload(); } else { setMessages((m) => m.filter((x) => x.id !== 'pending')); setText(message); }
  };
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast.success('Copied'); } catch { toast.error('Copying is not allowed in this browser'); } };
  const remove = async (s) => (await confirm({ title: 'Delete this chat?', text: s.title })) && run(async () => { await api.delete(`/chat/${s.id}`); if (s.id === id) open(null); await sessions.reload(); }, { key: 'delete' });
  const list = <><Button fullWidth variant="outlined" startIcon={<Plus size={17} />} onClick={() => open(null)}>New chat</Button><ul className="mt-3 space-y-1">{sessions.data?.map((s) => <li key={s.id} className={`flex items-center rounded-xl ${s.id === id ? 'soft' : ''}`}><button onClick={() => open(s.id)} className="min-w-0 flex-1 truncate px-3 py-2 text-left text-sm font-medium">{s.title}</button><IconButton size="small" aria-label={`Delete chat ${s.title}`} onClick={() => remove(s)}><Trash2 size={15} /></IconButton></li>)}</ul>{sessions.data?.length === 0 && <p className="muted mt-4 text-center text-sm">Your chats will be listed here.</p>}{sessions.error && <p className="muted mt-4 text-center text-sm">Could not load your chats. <button className="underline" onClick={sessions.reload}>Retry</button></p>}</>;
  return (
    <div className="card flex h-[calc(100dvh-7.5rem)] overflow-hidden">
      <aside className={`line w-full shrink-0 overflow-y-auto border-r p-3 md:block md:w-64 ${showList ? '' : 'hidden'}`}>{list}</aside>
      <section className={`min-w-0 flex-1 flex-col md:flex ${showList ? 'hidden' : 'flex'}`}>
        <header className="line flex items-center gap-2 border-b px-4 py-3"><h1 className="flex-1 font-bold">Career assistant</h1><span className="md:hidden"><IconButton aria-label="Show chats" onClick={() => setShowList(true)}><History size={19} /></IconButton></span></header>
        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {loading && <Skeleton variant="rounded" height={90} />}{error && <ErrorState error={error} onRetry={() => open(id)} />}
          {!loading && !error && !messages.length && <div className="mx-auto max-w-xl pt-[8vh] text-center"><MessageSquare className="accent mx-auto" size={32} /><h2 className="mt-3 text-2xl font-extrabold">What is on your mind?</h2><p className="muted mt-1 text-sm">Ask about careers, learning, resumes or interviews.</p><div className="mt-6 grid gap-2 sm:grid-cols-2">{STARTERS.map((s) => <button key={s} disabled={Boolean(busy)} onClick={() => send(s)} className="line rounded-xl border p-3 text-left text-sm font-medium hover:bg-[var(--soft)]">{s}</button>)}</div></div>}
          {messages.map((m) => m.role === 'user' ? <div key={m.id} className="flex justify-end"><p className="brand-gradient max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md px-4 py-2.5 text-white">{m.content}</p></div> : <div key={m.id} className="max-w-[92%]"><div className="prose-chat break-words text-[15px] leading-relaxed"><Markdown components={link}>{m.content}</Markdown></div><Button size="small" startIcon={<Copy size={14} />} onClick={() => copy(m.content)}>Copy</Button></div>)}
          {busy === true && <div role="status" aria-label="Assistant is thinking" className="flex gap-1.5 py-2">{[0, 1, 2].map((i) => <span key={i} className="brand-gradient size-2.5 animate-bounce rounded-full" style={{ animationDelay: `${i * 0.15}s` }} />)}</div>}
          <div ref={end} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="line border-t p-3"><div className="line flex items-end gap-2 rounded-2xl border p-1.5 pl-4 focus-within:border-[var(--chart)]"><textarea aria-label="Message" rows={Math.min(6, text.split('\n').length)} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} placeholder="Ask a career question" className="flex-1 resize-none bg-transparent py-2 outline-none!" /><IconButton type="submit" aria-label="Send" disabled={!text.trim() || Boolean(busy)} color="primary"><Send size={19} /></IconButton></div><p className="muted mt-1.5 text-center text-xs">AI can be wrong. Check important facts with official sources.</p></form>
      </section>
    </div>
  );
}
