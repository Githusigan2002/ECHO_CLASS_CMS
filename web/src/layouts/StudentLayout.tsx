import type { ReactNode } from 'react';
import { AcademicPortalLayout } from './AcademicPortalLayout';

export function StudentLayout({ children, title }: { children: ReactNode; title?: string }) {
  return <AcademicPortalLayout portal="student" title={title}>{children}</AcademicPortalLayout>;
}
