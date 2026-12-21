import { useEffect, useState, type ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { Menu, LogOut, Search, GraduationCap, LayoutDashboard, BookOpen, UserRound, Building2, Network, Layers, Users, CalendarDays, ClipboardCheck, FolderOpen, BarChart3, MessageSquare, ShieldAlert, Megaphone, Bell, Settings } from 'lucide-react';
import { authService, getSession } from '../services/authService';
import { apiErrorMessage } from '../services/apiClient';
import { AuditHistory } from '../components/auth/AuditHistory';
import { portalService } from '../services/portalService';
import { NotificationCount } from '../components/NotificationCount';
import { ResponsiveNavigation } from '../components/ResponsiveNavigation';
import brandLogo from '../assets/echo-class-logo.png';
import { portalNavigation, type Portal } from '../pages/features/portalConfig';
import '../pages/features/super-admin/platform.css';
import './academicPortal.css';
import { universityAdminTheme as academicPortalTheme } from './universityAdminTheme';
import './universityAdmin.css';
import './academicRoleTheme.css';
import './lecturerPortal.css';

const portalLabels = { admin: 'University administration', lecturer: 'Lecturer workspace', student: 'Student workspace' };
const navigationIcons: Record<string, typeof BookOpen> = {
  dashboard: LayoutDashboard, university: Building2, faculties: Building2, departments: Network,
  courses: BookOpen, batches: Layers, classes: Layers, subjects: BookOpen, students: Users,
  lecturers: GraduationCap, timetable: CalendarDays, attendance: ClipboardCheck,
  assignments: ClipboardCheck, 'assignment-submissions': FolderOpen, practicals: ClipboardCheck,
  'practical-submissions': FolderOpen, resources: FolderOpen, grades: BarChart3, feedback: MessageSquare,
  harassment: ShieldAlert, announcements: Megaphone, profile: UserRound, settings: Settings,
  performance: BarChart3, 'anonymous-feedback': MessageSquare,
};
export function AcademicPortalLayout({ portal, title, children }: { portal: Portal; title?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const session = getSession();
  const universityId = portal === 'admin' ? session?.universityId : null;
  const [university, setUniversity] = useState<{ id: string; name: string } | null>(null);
  useEffect(() => {
    if (!universityId) return;
    let active = true;
    portalService.get('universities', universityId).then(record => {
      if (active && typeof record.name === 'string') setUniversity({ id: universityId, name: record.name });
    }).catch(() => {
      if (active) setUniversity(null);
    });
    return () => { active = false; };
  }, [universityId]);
  const accountName = portal === 'admin'
    ? (university && university.id === universityId ? university.name : 'University administration')
    : session?.name || 'My account';
  const navigate = useNavigate();
  const navigation = portalNavigation[portal].filter(([, label]) => label.toLowerCase().includes(search.toLowerCase()));
  const content = <div className={`academic-layout ${portal === 'admin' ? 'ua-theme' : `academic-role-theme ${portal}-theme`}`}>
    <a className="academic-skip" href="#academic-content">Skip to content</a>
    <ResponsiveNavigation id="academic-navigation" className="academic-sidebar" themeClassName={portal === 'admin' ? 'ua-theme' : `academic-role-theme ${portal}-theme`} open={open} onClose={() => setOpen(false)} aria-label={`${portalLabels[portal]} navigation panel`}>
      <button className="mobile-navigation-close" onClick={() => setOpen(false)}>Close navigation</button>
      <Link className="academic-brand" to={`/${portal}/dashboard`} onClick={() => setOpen(false)}><img src={brandLogo} alt="" width={40} height={40} /><div><strong>ECHO CLASS</strong><small>{portalLabels[portal]}</small></div></Link>
      <label className="academic-search"><Search size={16} /><input aria-label="Find a page" placeholder="Find a page…" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <nav aria-label={`${portalLabels[portal]} navigation`}>{navigation.map(([path, label]) => {
        const Icon = navigationIcons[path] || BookOpen;
        return <NavLink key={path} to={`/${portal}/${path}`} end={path === 'dashboard'} className={({ isActive }) => isActive ? 'academic-nav active' : 'academic-nav'} onClick={() => setOpen(false)}><Icon size={17} /><span>{label}</span></NavLink>;
      })}{!navigation.length && <p className="academic-no-results">No pages match your search.</p>}</nav>
      <button className="academic-logout" disabled={signingOut} onClick={async () => { setSigningOut(true); setLogoutError(''); try { await authService.logout(); navigate('/login', { replace: true }); } catch (error) { setLogoutError(`Sign-out could not be confirmed. ${apiErrorMessage(error)}`); } finally { setSigningOut(false); } }}><LogOut size={17} />{signingOut ? 'Signing out…' : 'Sign out'}</button>
    </ResponsiveNavigation>
    <div className="academic-main">
      <header className="academic-header">
        <div className="academic-header-title"><button className="academic-menu" aria-label="Open navigation" aria-controls="academic-navigation" aria-expanded={open} onClick={() => setOpen(v => !v)}><Menu size={21} /></button><span>{title || portalLabels[portal]}</span></div>
        <div className="academic-header-actions">
          <NavLink to={`/${portal}/notifications`} className={({ isActive }) => `academic-notifications${isActive ? ' active' : ''}`} aria-label="Notifications" title="Notifications"><Bell size={20} aria-hidden="true" /><NotificationCount /></NavLink>
          <Link to={`/${portal}/profile`} className="academic-account" title={accountName}><span>{portal === 'admin' ? <UserRound size={20} aria-hidden="true" /> : session?.name?.slice(0, 1).toUpperCase() || '?'}</span><div><strong>{accountName}</strong><small>{portalLabels[portal]}</small></div></Link>
        </div>
      </header>
      <main id="academic-content" tabIndex={-1}>{logoutError && <div className="platform-error" role="alert">{logoutError}</div>}{children}{portal === 'admin' && title === 'Account settings' && <AuditHistory />}</main>
    </div>
  </div>;
  return <ThemeProvider theme={academicPortalTheme}>{content}</ThemeProvider>;
}
