import { BarChart3, Bell, BookOpen, Briefcase, ClipboardCheck, Compass, Cpu, FileText, FolderKanban, GraduationCap, HelpCircle, LayoutDashboard, Map, MessageSquare, Mic, Settings, Target, User, Users, Wrench } from 'lucide-react';

const items = {
  dashboard: ['/app', 'Dashboard', LayoutDashboard], profile: ['/app/profile', 'Profile', User], assess: ['/app/assessments', 'Assessments', ClipboardCheck], careers: ['/app/careers', 'Career advisor', Compass],
  gap: ['/app/skill-gap', 'Skill gap', Target], roadmaps: ['/app/roadmaps', 'Roadmaps', Map], resume: ['/app/resume', 'Resume', FileText], interviews: ['/app/interviews', 'Interviews', Mic],
  projects: ['/app/projects', 'Projects', FolderKanban], jobs: ['/app/jobs', 'Jobs', Briefcase], chat: ['/app/chat', 'AI assistant', MessageSquare],
};
const groups = (...g) => g.map(([title, ...keys]) => ({ title, items: keys.map((k) => items[k]) }));
// Same features for everyone; the order reflects what each role usually needs first.
export const USER_NAV = {
  student: groups(['Overview', 'dashboard', 'profile'], ['Discover', 'assess', 'careers', 'gap'], ['Learn', 'roadmaps', 'projects', 'chat'], ['Get hired', 'resume', 'interviews', 'jobs']),
  job_seeker: groups(['Overview', 'dashboard', 'profile'], ['Get hired', 'jobs', 'resume', 'interviews'], ['Grow', 'gap', 'roadmaps', 'projects', 'chat'], ['Discover', 'assess', 'careers']),
  professional: groups(['Overview', 'dashboard', 'profile'], ['Grow', 'gap', 'roadmaps', 'careers', 'chat'], ['Opportunities', 'jobs', 'resume', 'interviews'], ['More', 'assess', 'projects']),
};
export const ADMIN_NAV = [
  { title: 'Overview', items: [['/admin', 'Dashboard', LayoutDashboard], ['/admin/reports', 'Reports', BarChart3], ['/admin/ai-usage', 'AI usage', Cpu]] },
  { title: 'People', items: [['/admin/users', 'Users', Users], ['/admin/students', 'Students', GraduationCap], ['/admin/notifications', 'Announcements', Bell]] },
  { title: 'Content', items: [['/admin/careers', 'Careers', Compass], ['/admin/skills', 'Skills', Wrench], ['/admin/assessments', 'Assessments', ClipboardCheck], ['/admin/questions', 'Questions', HelpCircle], ['/admin/resources', 'Resources', BookOpen], ['/admin/roadmaps', 'Roadmaps', Map]] },
  { title: 'Opportunities', items: [['/admin/jobs', 'Jobs', Briefcase], ['/admin/internships', 'Internships', GraduationCap]] },
  { title: 'System', items: [['/admin/settings', 'Settings', Settings]] },
];
