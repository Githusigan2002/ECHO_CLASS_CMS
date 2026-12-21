import React, { useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { ResponsiveNavigation } from '../components/ResponsiveNavigation';
import brandLogo from '../assets/echo-class-logo.png';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import '../pages/features/super-admin/platform.css';
import '../pages/features/super-admin/monitoringDashboard.css';
import '../pages/features/super-admin/superAdminTheme.css';
import {
  IconDashboard, IconUniversity, IconLecturer, IconGrade,
  IconAnnouncement, IconFileText, IconSettings, IconStudent,
  IconSearch, IconLogOut
} from '../components/common/Icons';
import { authService, getSession } from '../services/authService';
import { apiErrorMessage } from '../services/apiClient';

interface SuperAdminNavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
}

interface SuperAdminLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}

export const SuperAdminLayout: React.FC<SuperAdminLayoutProps> = ({ children, title }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getSession();
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobile = useMediaQuery('(max-width:800px)');
  const sidebarCollapsed = !mobile && desktopCollapsed;
  const [searchQuery, setSearchQuery] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  const navItems: SuperAdminNavItem[] = [
    { label: 'Dashboard', path: '/super-admin/dashboard', icon: <IconDashboard size={18} /> },
    { label: 'University Management', path: '/super-admin/universities', icon: <IconUniversity size={18} /> },
    { label: 'University Administrators', path: '/super-admin/administrators', icon: <IconLecturer size={18} /> },
    { label: 'Platform Analytics', path: '/super-admin/analytics', icon: <IconGrade size={18} /> },
    { label: 'Platform Announcements', path: '/super-admin/announcements', icon: <IconAnnouncement size={18} /> },
    { label: 'Notifications', path: '/super-admin/notifications', icon: <IconAnnouncement size={18} /> },
    { label: 'Audit Logs', path: '/super-admin/audit-logs', icon: <IconFileText size={18} /> },
    { label: 'System Settings', path: '/super-admin/settings', icon: <IconSettings size={18} /> },
    { label: 'My Profile', path: '/super-admin/profile', icon: <IconStudent size={18} /> },
  ];

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true); setLogoutError('');
    try { await authService.logout(); navigate('/login'); }
    catch (error) { setLogoutError(`Sign-out could not be confirmed. ${apiErrorMessage(error)}`); }
    finally { setSigningOut(false); }
  };

  const isActive = (path: string) => {
    if (path === '/super-admin/universities') {
      return (
        location.pathname === path ||
        location.pathname.startsWith('/super-admin/universities/')
      );
    }
    return location.pathname === path;
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const q = searchQuery.toLowerCase().trim();
    if (q.includes('univ') || q.includes('tenant') || q.includes('college')) {
      navigate('/super-admin/universities');
    } else if (q.includes('admin') || q.includes('user') || q.includes('person')) {
      navigate('/super-admin/administrators');
    } else if (q.includes('announce') || q.includes('notice')) {
      navigate('/super-admin/announcements');
    } else if (q.includes('log') || q.includes('audit')) {
      navigate('/super-admin/audit-logs');
    } else if (q.includes('setting') || q.includes('config') || q.includes('2fa') || q.includes('maint')) {
      navigate('/super-admin/settings');
    } else if (q.includes('stat') || q.includes('metric') || q.includes('analytic')) {
      navigate('/super-admin/analytics');
    } else {
      navigate(`/super-admin/universities?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  const initials = session?.name
    ? session.name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase()
    : 'SA';

  return (
    <div className="sd-theme sa-portal" style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-page)', color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}>
      <a className="academic-skip" href="#platform-content">Skip to content</a>
      <ResponsiveNavigation id="platform-navigation" themeClassName="sd-theme sa-portal" open={mobileOpen} onClose={() => setMobileOpen(false)} aria-label="Platform navigation panel" className={`platform-sidebar ${sidebarCollapsed ? 'is-collapsed' : ''}`} style={{
        width: sidebarCollapsed ? 72 : 260,
        minWidth: sidebarCollapsed ? 72 : 260,
        background: 'var(--sidebar-bg)',
        borderRight: '1px solid var(--sidebar-border)',
        display: 'flex',
        flexDirection: 'column',
        position: 'sticky',
        top: 0,
        height: '100vh',
        zIndex: 100,
        transition: 'width 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        boxShadow: 'var(--shadow-sm)',
      }}>
        {/* Brand Header */}
        <div style={{
          height: 64,
          padding: sidebarCollapsed ? '0 16px' : '0 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          borderBottom: '1px solid var(--sidebar-border)',
        }}>
          <button
            type="button"
            aria-label={mobile ? 'Close navigation' : sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
            onClick={() => mobile ? setMobileOpen(false) : setDesktopCollapsed(!desktopCollapsed)}
            style={{
              width: 36, height: 36, borderRadius: 10,
              padding: 0, background: 'transparent', overflow: 'hidden',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', flexShrink: 0,
              border: '1px solid var(--brand-secondary)',
            }}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <img src={brandLogo} alt="" width={36} height={36} />
          </button>
          {!sidebarCollapsed && (
            <div style={{ minWidth: 0 }}>
              <div style={{ color: 'var(--text-primary)', fontFamily: 'Inter', fontWeight: 600, fontSize: '0.98rem', letterSpacing: '0.02em', lineHeight: 1.1 }}>
                ECHO CLASS
              </div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 1 }}>
                Super Admin Portal
              </div>
            </div>
          )}
        </div>

        {/* Company Governance Badge */}
        {!sidebarCollapsed && (
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--sidebar-border)' }}>
            <div style={{
              background: 'var(--bg-element)',
              border: '1px solid var(--border)',
              borderRadius: 10, padding: '8px 12px',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--status-active)', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ color: 'var(--text-primary)', fontSize: '0.78rem', fontWeight: 700, lineHeight: 1.2 }}>
                  SaaS Platform Owner
                </div>
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.65rem', fontWeight: 600 }}>
                  Global Systems Admin
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Nav Items */}
        <nav aria-label="Platform navigation" style={{ flex: 1, overflowY: 'auto', padding: '12px 0' }}>
          <div style={{ padding: '0 12px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {navItems.map(item => {
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: sidebarCollapsed ? '10px 0' : '10px 14px',
                    borderRadius: 12,
                    textDecoration: 'none',
                    background: active ? 'var(--sidebar-active-bg)' : 'transparent',
                    color: active ? 'var(--sidebar-text-active)' : 'var(--sidebar-text)',
                    fontWeight: active ? 700 : 500,
                    transition: 'all 0.15s ease',
                    justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                  }}
                  onMouseEnter={e => {
                    if (!active) (e.currentTarget as HTMLElement).style.background = 'var(--sidebar-hover-bg)';
                  }}
                  onMouseLeave={e => {
                    if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent';
                  }}
                  title={sidebarCollapsed ? item.label : ''}
                >
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: active ? 'var(--brand-primary)' : 'var(--sidebar-label)' }}>
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="platform-nav-label" style={{ fontSize: '0.83rem', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Logout Button */}
        <div style={{ padding: '12px 12px', borderTop: '1px solid var(--sidebar-border)' }}>
          <button
            onClick={handleLogout}
            disabled={signingOut}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: sidebarCollapsed ? '10px 0' : '9px 14px',
              borderRadius: 12,
              border: 'none',
              background: 'transparent',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              fontSize: '0.83rem',
              fontWeight: 600,
              fontFamily: 'inherit',
              justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'var(--sa-danger-bg)'; e.currentTarget.style.color = 'var(--sa-danger)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
            title={sidebarCollapsed ? 'Logout' : ''}
          >
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IconLogOut size={16} />
            </span>
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </ResponsiveNavigation>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Sticky Top Header */}
        <header className="platform-topbar" style={{
          height: 64,
          background: 'var(--sidebar-bg)',
          borderBottom: '1px solid var(--sidebar-border)',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 90,
          boxShadow: 'var(--shadow-xs)',
        }}>
          {mobile && <button className="platform-mobile-menu" aria-label="Open navigation" aria-controls="platform-navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>Menu</button>}
          {/* Title / Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ fontFamily: 'Inter', fontWeight: 600, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              {title || 'Super Admin Platform Portal'}
            </div>
            <form className="platform-global-search" onSubmit={handleSearchSubmit}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 10,
                background: 'var(--bg-input)', borderRadius: 24, padding: '8px 16px',
                width: 300, border: '1px solid var(--border)',
              }}>
                <IconSearch size={15} />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  aria-label="Search platform"
                  placeholder="Search tenants, admins, settings..."
                  style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.83rem', color: 'var(--text-primary)', width: '100%', fontFamily: 'inherit' }}
                />
              </div>
            </form>
          </div>

          {/* Right Action Icons & Profile */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>

            {/* Profile Menu Trigger */}
            <button
              type="button"
              aria-label="My profile"
              onClick={() => navigate('/super-admin/profile')}
              style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', padding: '4px 8px', borderRadius: 12, border: 'none', background: 'transparent', fontFamily: 'inherit' }}
            >
              <div style={{
                width: 36, height: 36, borderRadius: '50%',
                background: 'var(--bg-element)',
                color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.8rem', fontWeight: 700, boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
              }}>
                {initials}
              </div>
              <div className="platform-profile-name" style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '0.83rem', fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                  {session?.name || 'Super Admin'}
                </span>
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Platform Owner</span>
              </div>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main id="platform-content" tabIndex={-1} style={{ flex: 1, padding: 0, minWidth: 0 }}>
          {logoutError && <div className="platform-error" role="alert">{logoutError}</div>}
          {children}
        </main>
      </div>
    </div>
  );
};
