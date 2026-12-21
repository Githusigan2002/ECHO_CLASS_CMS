import type { ReactNode } from 'react';
import { AcademicPortalLayout } from './AcademicPortalLayout';

export function AdminLayout({ children, title }: { children: ReactNode; title?: string }) {
  return <AcademicPortalLayout portal="admin" title={title}>{children}</AcademicPortalLayout>;
}
