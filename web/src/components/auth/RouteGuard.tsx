import { useEffect, useState, type PropsWithChildren } from 'react';
import { isAxiosError } from 'axios';
import { Navigate, useLocation } from 'react-router-dom';
import { VerificationErrorPage } from './VerificationErrorPage';

import { authService, getSession, roleHome } from '../../services/authService';
import type { UserRole, UserSession } from '../../services/authService';
import { apiErrorMessage } from '../../services/apiClient';

const routeRoles: Array<[string, UserRole]> = [
  ['/super-admin', 'super_admin'],
  ['/admin', 'university_admin'],
  ['/lecturer', 'lecturer'],
  ['/student', 'student'],
];

export function RouteGuard({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  const requiredRole = routeRoles.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.[1];
  const session = getSession();
  const sessionToken = session?.token;
  const key = `${requiredRole || ''}:${sessionToken || ''}`;
  const [checked, setChecked] = useState<{
    key: string;
    revision: number;
    user: UserSession | null;
    error?: { unavailable: boolean; message: string };
  }>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!requiredRole || !sessionToken) return;
    let active = true;
    authService.currentUser().then(() => {
      if (active) setChecked({ key, revision, user: getSession() });
    }).catch(error => {
      if (!active) return;
      const unavailable = isAxiosError(error) && (!error.response || [502, 503, 504].includes(error.response.status));
      setChecked({ key, revision, user: null, error: { unavailable, message: apiErrorMessage(error) } });
    });
    return () => { active = false; };
  }, [key, requiredRole, sessionToken, revision]);
  if (!requiredRole) return children;
  if (!session) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (checked?.key !== key) return <p role="status">Verifying your account…</p>;
  if (checked.error) return <VerificationErrorPage {...checked.error} retrying={checked.revision !== revision} onRetry={() => setRevision(value => value + 1)} />;
  if (!checked.user) return <Navigate to="/login" replace />;
  if (checked.user.role !== requiredRole) return <Navigate to={roleHome[checked.user.role]} replace />;
  return children;
}
