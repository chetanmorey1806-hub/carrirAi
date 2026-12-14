import { Button, Pagination, Skeleton } from '@mui/material';
import { motion } from 'framer-motion';
import { CircleAlert, Inbox, Info, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Page = ({ title, subtitle, actions, children }) => (
  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>{subtitle && <p className="muted mt-1 max-w-2xl">{subtitle}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
    {children}
  </motion.div>
);
export const Card = ({ title, action, className = '', children }) => (
  <section className={`card min-w-0 p-5 ${className}`}>
    {(title || action) && <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-bold">{title}</h2>{action}</div>}
    {children}
  </section>
);
export const TextLink = ({ to, children }) => <Link to={to} className="accent text-sm font-semibold hover:underline">{children}</Link>;
export const Empty = ({ icon: Icon = Inbox, title, text, action }) => (
  <div className="flex flex-col items-center px-4 py-10 text-center">
    <span className="soft mb-3 grid size-12 place-items-center rounded-2xl"><Icon size={22} /></span>
    <p className="font-bold">{title}</p>{text && <p className="muted mt-1 max-w-sm text-sm">{text}</p>}{action && <div className="mt-4">{action}</div>}
  </div>
);
export const ErrorState = ({ error, onRetry }) => (
  <div role="alert" className="card"><Empty icon={CircleAlert} title="We could not load this" text={error?.message} action={onRetry && <Button variant="outlined" onClick={onRetry}>Try again</Button>} /></div>
);
export const Loading = ({ rows = 3 }) => (
  <div className="grid gap-4 md:grid-cols-3" aria-busy="true" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} variant="rounded" height={150} sx={{ borderRadius: '18px' }} />)}</div>
);
/** Renders children(data) once loaded; keeps showing old data during a reload. */
export const Async = ({ state, rows, children }) => (state.data ? children(state.data) : state.error ? <ErrorState error={state.error} onRetry={state.reload} /> : <Loading rows={rows} />);

export const Bar = ({ value, label }) => (
  <div role="progressbar" aria-label={label ?? 'Progress'} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full" style={{ background: 'var(--soft)' }}>
    <div className="brand-gradient h-full rounded-full transition-[width] duration-500" style={{ width: `${value}%` }} />
  </div>
);
export function Ring({ value, size = 96, caption }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${caption ?? 'Score'}: ${value} out of 100`}>
      <svg viewBox="0 0 100 100" className="-rotate-90"><circle cx="50" cy="50" r={r} fill="none" stroke="var(--soft)" strokeWidth="9" />
        <motion.circle cx="50" cy="50" r={r} fill="none" stroke="var(--chart)" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 0.8 }} opacity={value ? 1 : 0} /></svg>
      <div className="absolute inset-0 grid place-content-center text-center"><span className="font-extrabold leading-none" style={{ fontSize: size * 0.26 }}>{value}</span>{caption && size >= 90 && <span className="muted text-[10px]">{caption}</span>}</div>
    </div>
  );
}
export const Tags = ({ items, plain, empty = 'None' }) => (items?.length ? <div className="flex flex-wrap gap-1.5">{items.map((t) => <span key={t} className={`tag ${plain ? 'tag-plain' : ''}`}>{t}</span>)}</div> : <p className="muted text-sm">{empty}</p>);
export const Note = ({ children, icon: Icon = Info }) => <div className="soft flex gap-2.5 rounded-xl px-4 py-3 text-sm"><Icon size={18} className="mt-0.5 shrink-0" /><div className="min-w-0">{children}</div></div>;
export const AiButton = ({ busy, children, ...p }) => <Button variant="contained" loading={Boolean(busy)} loadingPosition="start" startIcon={<Sparkles size={17} />} {...p}>{children}</Button>;
export const Pager = ({ data, onChange }) => (data?.pages > 1 ? <div className="flex justify-center pt-2"><Pagination count={data.pages} page={data.page} onChange={(_, p) => onChange(p)} color="primary" /></div> : null);
export const Bullets = ({ items }) => <ul className="list-disc space-y-1 pl-5 text-sm">{items?.map((x, i) => <li key={i}>{x}</li>)}</ul>;
export const Section = ({ title, children }) => <div><h3 className="mb-1.5 text-sm font-bold">{title}</h3>{children}</div>;
export const Resources = ({ items }) => (items?.length ? <ul className="space-y-1.5 text-sm">{items.map((r) => <li key={r.id}><a className="accent font-semibold hover:underline" href={r.url} target="_blank" rel="noreferrer noopener">{r.title}</a> <span className="muted">{r.provider}{r.skill ? `, ${r.skill}` : ''}</span></li>)}</ul> : <p className="muted text-sm">No approved resources for these skills yet.</p>);
