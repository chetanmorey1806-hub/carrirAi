import { ClipboardCheck, Compass, Map } from 'lucide-react';
import Brand from './Brand.jsx';
import { ThemeButton } from './AppLayout.jsx';

const POINTS = [[ClipboardCheck, 'Understand your strengths and interests'], [Compass, 'See careers that fit, and why'], [Map, 'Follow a plan built around your week']];
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="brand-gradient hidden flex-col justify-between p-12 text-white lg:flex">
        <Brand light />
        <div><p className="max-w-md text-4xl font-extrabold leading-tight">Discover your future. Build your career.</p>
          <ul className="mt-8 space-y-4">{POINTS.map(([I, t]) => <li key={t} className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-white/15"><I size={20} /></span>{t}</li>)}</ul></div>
        <p className="text-sm text-white/80">Guidance to help you decide. The decision is always yours.</p>
      </aside>
      <main className="flex flex-col p-5 sm:p-10">
        <div className="flex items-center justify-between"><span className="lg:invisible"><Brand /></span><ThemeButton /></div>
        <div className="m-auto w-full max-w-md py-8"><h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>{subtitle && <p className="muted mt-2">{subtitle}</p>}<div className="mt-7">{children}</div></div>
      </main>
    </div>
  );
}
