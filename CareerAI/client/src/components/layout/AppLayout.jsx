import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Badge, Drawer, IconButton, Tooltip } from '@mui/material';
import { Bell, Home, LogOut, Menu, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useThemeMode } from '../../context/ThemeContext.jsx';
import { ROLE } from '../../utils/format.js';
import { api } from '../../services/api.js';
import Brand from './Brand.jsx';
import { ADMIN_NAV, USER_NAV } from './nav.js';

export function ThemeButton(p) {
  const { mode, toggle } = useThemeMode();
  return <Tooltip title={mode === 'dark' ? 'Light mode' : 'Dark mode'}><IconButton onClick={toggle} aria-label="Switch colour theme" {...p}>{mode === 'dark' ? <Sun size={20} /> : <Moon size={20} />}</IconButton></Tooltip>;
}
export default function AppLayout({ admin }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    document.getElementById('main')?.scrollTo?.(0, 0); window.scrollTo(0, 0);
    let live = true;
    api.get('/notifications', { limit: 1 }).then((d) => live && setUnread(d.unread)).catch(() => {});
    return () => { live = false; };
  }, [pathname]);

  const nav = admin ? ADMIN_NAV : USER_NAV[user.role] ?? USER_NAV.student;
  const sidebar = (
    <div className="flex h-full flex-col p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
      <Brand to={admin ? '/admin' : '/app'} />
      <nav aria-label="Main" className="-mx-1 mt-5 flex-1 space-y-4 overflow-y-auto px-1">
        {nav.map((g) => (
          <div key={g.title}><p className="muted mb-1 px-3 text-[11px] font-bold">{g.title}</p>
            {g.items.map(([to, text, Icon]) => <NavLink key={to} to={to} end={to === '/app' || to === '/admin'} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'brand-gradient text-white' : 'muted hover:bg-[var(--soft)]'}`}><Icon size={18} />{text}</NavLink>)}
          </div>))}
      </nav>
      <div className="line mt-3 flex items-center gap-2 border-t pt-3">
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{user.full_name}</p><p className="muted text-xs">{ROLE[user.role]}</p></div>
        <Tooltip title="Sign out"><IconButton onClick={logout} aria-label="Sign out"><LogOut size={18} /></IconButton></Tooltip>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3 focus:text-black">Skip to content</a>
      <aside className="line fixed inset-y-0 left-0 hidden w-64 border-r bg-[var(--surface)] lg:block">{sidebar}</aside>
      <Drawer open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: 272 } } }}>{sidebar}</Drawer>
      <header className="glass line sticky top-0 z-20 flex items-center gap-1 border-b px-3 py-2 sm:px-6" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
        <span className="lg:hidden"><IconButton onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={22} /></IconButton></span>
        <span className="lg:hidden"><Brand to={admin ? '/admin' : '/app'} /></span>
        <span className="flex-1" />
        {user.role === 'admin' && <Link to={admin ? '/app' : '/admin'} className="accent flex items-center gap-1.5 px-2 text-sm font-bold" aria-label={admin ? 'User view' : 'Admin panel'}>{admin ? <Home size={18} /> : <ShieldCheck size={18} />}<span className="hidden sm:inline">{admin ? 'User view' : 'Admin panel'}</span></Link>}
        <ThemeButton />
        <IconButton component={Link} to="/app/notifications" aria-label={`Notifications, ${unread} unread`}><Badge badgeContent={unread} color="error" max={99}><Bell size={20} /></Badge></IconButton>
      </header>
      <main id="main" className="mx-auto max-w-7xl p-4 sm:p-6" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}><Outlet context={{ setUnread }} /></main>
    </div>
  );
}
