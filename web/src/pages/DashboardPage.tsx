import { Navigate } from 'react-router-dom';
import { getSession, roleHome } from '../services/authService';

export function DashboardPage() {
  const session = getSession();
  return <Navigate to={session ? roleHome[session.role] || '/login' : '/login'} replace />;
}
