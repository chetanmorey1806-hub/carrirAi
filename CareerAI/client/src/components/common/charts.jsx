import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// Single-series charts only: one hue, recessive axes, text in ink colours rather than series colours.
const tick = { fill: 'var(--muted)', fontSize: 12 };
const tip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)' }, itemStyle: { color: 'var(--ink)' }, labelStyle: { color: 'var(--muted)' } };

/** Labelled horizontal bars. data: [{ name, value }]; max = null scales to the largest value. */
export function ScoreBars({ data, unit = '%', max = 100, label }) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ul aria-label={label} className="space-y-3.5">{data.map((d) => (
      <li key={d.name} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm" title={`${d.name}: ${d.value}${unit}`}>
        <span>{d.name}</span>
        <span className="h-2.5 overflow-hidden rounded-full" style={{ background: 'var(--soft)' }}><i className="block h-full rounded-full" style={{ width: `${(d.value / top) * 100}%`, background: 'var(--chart)' }} /></span>
        <strong className="min-w-10 text-right tabular-nums">{d.value.toLocaleString()}{unit}</strong>
      </li>))}</ul>
  );
}
export const Trend = ({ data, label, height = 210, max }) => (
  <div role="img" aria-label={`${label}. Latest value ${data.at(-1)?.value ?? 0}, highest ${Math.max(0, ...data.map((d) => d.value))}`} style={{ height }}>
    <ResponsiveContainer>
      <AreaChart data={data} margin={{ left: -18, right: 10, top: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={tick} minTickGap={24} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={tick} domain={[0, max ?? 'auto']} width={50} />
        <Tooltip formatter={(v) => [v, label]} {...tip} />
        <Area isAnimationActive={false} type="monotone" dataKey="value" stroke="var(--chart)" strokeWidth={2} fill="var(--chart)" fillOpacity={0.12} dot={data.length < 12 ? { r: 4, fill: 'var(--chart)', strokeWidth: 0 } : false} activeDot={{ r: 5 }} />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);
/** Your level (bar) against the level needed (marker). rows: compareSkills().rows */
export const SkillCompare = ({ rows }) => (
  <div>
    <div className="muted mb-3 flex gap-5 text-xs"><span className="flex items-center gap-1.5"><i className="h-2 w-5 rounded" style={{ background: 'var(--chart)' }} />Your level</span><span className="flex items-center gap-1.5"><i className="h-3.5 w-0.5" style={{ background: 'var(--ink)' }} />Level needed</span></div>
    <ul className="space-y-3">{rows.map((r) => (
      <li key={r.skill_id} className="grid grid-cols-[minmax(0,9rem)_1fr_5.5rem] items-center gap-3 text-sm">
        <span className="truncate" title={r.name}>{r.name}</span>
        <span className="relative h-2.5 rounded-full" style={{ background: 'var(--soft)' }}><i className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(r.user_level / 3) * 100}%`, background: 'var(--chart)' }} /><i className="absolute -inset-y-1 w-0.5" style={{ left: `calc(${(r.required_level / 3) * 100}% - 2px)`, background: 'var(--ink)' }} /></span>
        <span className="muted text-right text-xs font-semibold">{r.status === 'strong' ? 'On target' : r.status === 'developing' ? 'Developing' : 'Missing'}</span>
      </li>))}</ul>
  </div>
);
