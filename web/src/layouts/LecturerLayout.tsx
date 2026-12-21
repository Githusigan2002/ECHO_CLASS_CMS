import type { ReactNode } from 'react';
import { AcademicPortalLayout } from './AcademicPortalLayout';

export function LecturerLayout({ children, title }: { children: ReactNode; title?: string }) {
  return <AcademicPortalLayout portal="lecturer" title={title}>{children}</AcademicPortalLayout>;
}
