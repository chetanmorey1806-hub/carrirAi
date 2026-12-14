import { Link, Navigate } from 'react-router-dom';
import { Button } from '@mui/material';
import { motion } from 'framer-motion';
import { ArrowRight, Briefcase, ClipboardCheck, Compass, FileText, Map, MessageSquare, Mic, Target } from 'lucide-react';
import Brand from '../components/layout/Brand.jsx';
import { ThemeButton } from '../components/layout/AppLayout.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { isNative } from '../services/api.js';

const STEPS = [
  [ClipboardCheck, 'Know yourself', 'Timed aptitude and technical tests, plus interest and work-style reflections.'],
  [Compass, 'Find careers that fit', 'A scoring method you can inspect, with reasons for every suggestion.'],
  [Target, 'See the gap', 'Your skills measured against what each role needs.'],
  [Map, 'Follow a plan', 'A roadmap sized to the hours you actually have each week.'],
];
const TOOLS = [[FileText, 'Resume review', 'A clear checklist score and specific edits for PDF and DOCX files.'], [Mic, 'Interview practice', 'Answer realistic questions and get feedback on each one.'], [MessageSquare, 'Career assistant', 'Ask anything about courses, roles or next steps.'], [Briefcase, 'Jobs and internships', 'Listings reviewed by an administrator, matched to your skills.']];

export default function Landing() {
  const { user } = useAuth();
  if (isNative) return <Navigate to={user ? '/app' : '/login'} replace />;
  const cta = user ? { to: user.role === 'admin' ? '/admin' : '/app', text: 'Open dashboard' } : { to: '/register', text: 'Create free account' };
  return (
    <div>
      <header className="glass line sticky top-0 z-20 border-b"><div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3"><Brand /><span className="flex-1" /><ThemeButton />{!user && <Button component={Link} to="/login">Sign in</Button>}<span className="hidden sm:block"><Button variant="contained" component={Link} to={cta.to}>{cta.text}</Button></span></div></header>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-6xl">Discover your future. <span className="brand-gradient bg-clip-text text-transparent">Build your career.</span></h1>
            <p className="muted mt-5 max-w-xl text-lg">Work out what suits you, which skills you are missing, and what to do this week. For students, job seekers and anyone planning a change.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Button size="large" variant="contained" endIcon={<ArrowRight size={18} />} component={Link} to={cta.to}>{cta.text}</Button>{!user && <Button size="large" variant="outlined" component={Link} to="/login">I have an account</Button>}</div>
          </motion.div>
          <motion.ol initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="card space-y-5 p-6 shadow-xl shadow-indigo-500/10">
            {STEPS.map(([I, t, d]) => <li key={t} className="flex gap-4"><span className="brand-gradient grid size-11 shrink-0 place-items-center rounded-xl text-white"><I size={20} /></span><div><p className="font-bold">{t}</p><p className="muted text-sm">{d}</p></div></li>)}
          </motion.ol>
        </section>
        <section className="line border-y bg-[var(--surface)]"><div className="mx-auto max-w-6xl px-4 py-16"><h2 className="text-3xl font-extrabold tracking-tight">Then go and get the job</h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">{TOOLS.map(([I, t, d]) => <div key={t}><I className="accent" /><p className="mt-3 font-bold">{t}</p><p className="muted mt-1 text-sm">{d}</p></div>)}</div></div></section>
        <p className="muted mx-auto max-w-3xl px-4 py-10 text-center text-sm">CareerAI offers guidance, not guarantees. Match scores are indicative, and assessments are self-reflection tools rather than clinical or scientific diagnoses.</p>
      </main>
    </div>
  );
}
