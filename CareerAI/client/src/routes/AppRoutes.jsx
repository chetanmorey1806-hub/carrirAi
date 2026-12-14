import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { Button } from '@mui/material';
import { useAuth } from '../context/AuthContext.jsx';
import AppLayout from '../components/layout/AppLayout.jsx';
import { ErrorState, Loading } from '../components/common/ui.jsx';
import { initNative } from '../utils/native.js';
import Landing from '../pages/Landing.jsx';
import { ForgotPassword, Login, Register, ResetPassword, VerifyEmail } from '../pages/auth/AuthPages.jsx';
import { CRUD } from '../pages/admin/crudConfig.js';

const L = (load, name = 'default') => lazy(() => load().then((m) => ({ default: m[name] })));
const Dashboard = L(() => import('../pages/dashboard/Dashboard.jsx'));
const Notifications = L(() => import('../pages/dashboard/Notifications.jsx'));
const Profile = L(() => import('../pages/profile/Profile.jsx'));
const assess = () => import('../pages/assessment/Assessments.jsx');
const [Assessments, Result] = [L(assess), L(assess, 'Result')];
const TakeAssessment = L(() => import('../pages/assessment/TakeAssessment.jsx'));
const Careers = L(() => import('../pages/career/Careers.jsx'));
const CareerDetail = L(() => import('../pages/career/CareerDetail.jsx'));
const SkillGap = L(() => import('../pages/career/SkillGap.jsx'));
const road = () => import('../pages/roadmap/Roadmaps.jsx');
const [Roadmaps, Roadmap] = [L(road), L(road, 'Roadmap')];
const Resume = L(() => import('../pages/resume/Resume.jsx'));
const inter = () => import('../pages/interview/Interviews.jsx');
const [Interviews, Interview] = [L(inter), L(inter, 'Interview')];
const Chat = L(() => import('../pages/chatbot/Chat.jsx'));
const Projects = L(() => import('../pages/projects/Projects.jsx'));
const jobs = () => import('../pages/jobs/Jobs.jsx');
const [Jobs, Job] = [L(jobs), L(jobs, 'Job')];
const AdminCrud = L(() => import('../pages/admin/AdminCrud.jsx'));
const adm = () => import('../pages/admin/AdminPages.jsx');
const [AdminDashboard, AdminAi, AdminReports, AdminSettings, AdminAnnouncements, AdminRoadmaps] = ['AdminDashboard', 'AdminAi', 'AdminReports', 'AdminSettings', 'AdminAnnouncements', 'AdminRoadmaps'].map((n) => L(adm, n));
const AdminUsers = L(() => import('../pages/admin/AdminUsers.jsx'));

function Guard({ admin }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to={admin ? '/admin/login' : '/login'} state={{ from: location.pathname + location.search }} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/app" replace />;
  return <Outlet />;
}
/** Signed-in visitors skip the sign-in pages and go where they were heading. */
function Guest() {
  const { user } = useAuth();
  const from = useLocation().state?.from;
  return user ? <Navigate to={from ?? (user.role === 'admin' ? '/admin' : '/app')} replace /> : <Outlet />;
}
const Lazy = () => { const context = useOutletContext(); return <Suspense fallback={<Loading />}><Outlet context={context} /></Suspense>; };
const NotFound = () => { const nav = useNavigate(); return <div className="grid min-h-[60vh] place-items-center text-center"><div><p className="accent text-6xl font-extrabold">404</p><p className="muted my-3">This page does not exist.</p><Button variant="contained" onClick={() => nav('/')}>Go home</Button></div></div>; };

export default function AppRoutes() {
  const { status, retry } = useAuth();
  useEffect(() => initNative(), []);
  if (status === 'loading') return <div className="mx-auto max-w-5xl p-6"><Loading /></div>;
  if (status === 'offline') return <div className="mx-auto max-w-lg p-6 pt-24"><ErrorState error={{ message: 'Cannot reach the CareerAI server. Check your connection and try again.' }} onRetry={retry} /></div>;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route element={<Guest />}>
        <Route path="/login" element={<Login key="user" />} /><Route path="/admin/login" element={<Login key="admin" admin />} /><Route path="/register" element={<Register />} /><Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route element={<Guard />}>
        <Route path="/app" element={<AppLayout />}><Route element={<Lazy />}>
          <Route index element={<Dashboard />} /><Route path="profile" element={<Profile />} /><Route path="notifications" element={<Notifications />} />
          <Route path="assessments" element={<Assessments />} /><Route path="assessments/:id" element={<TakeAssessment />} /><Route path="assessments/results/:id" element={<Result />} />
          <Route path="careers" element={<Careers />} /><Route path="careers/:id" element={<CareerDetail />} /><Route path="skill-gap" element={<SkillGap />} />
          <Route path="roadmaps" element={<Roadmaps />} /><Route path="roadmaps/:id" element={<Roadmap />} /><Route path="resume" element={<Resume />} />
          <Route path="interviews" element={<Interviews />} /><Route path="interviews/:id" element={<Interview />} /><Route path="chat" element={<Chat />} /><Route path="projects" element={<Projects />} />
          <Route path="jobs" element={<Jobs />} /><Route path="jobs/:id" element={<Job />} /><Route path="*" element={<NotFound />} />
        </Route></Route>
      </Route>
      <Route element={<Guard admin />}>
        <Route path="/admin" element={<AppLayout admin />}><Route element={<Lazy />}>
          <Route index element={<AdminDashboard />} /><Route path="users" element={<AdminUsers key="all" />} /><Route path="students" element={<AdminUsers key="students" role="student" />} />
          {Object.entries(CRUD).map(([k, c]) => <Route key={k} path={k} element={<AdminCrud key={k} config={c} />} />)}
          <Route path="roadmaps" element={<AdminRoadmaps />} /><Route path="ai-usage" element={<AdminAi />} /><Route path="notifications" element={<AdminAnnouncements />} /><Route path="reports" element={<AdminReports />} /><Route path="settings" element={<AdminSettings />} /><Route path="*" element={<NotFound />} />
        </Route></Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
