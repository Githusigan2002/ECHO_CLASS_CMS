import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import brandLogo from '../../assets/echo-class-logo.png';
import './AuthPages.css';

export function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="access-page"><div className="access-wrap">
    <Link to="/" className="access-brand" aria-label="ECHO CLASS home"><img src={brandLogo} alt="" width={32} height={32} /><span>ECHO CLASS</span></Link>
    <section className="access-card">{children}</section>
    <footer className="access-footer">&copy; {new Date().getFullYear()} ECHO CLASS</footer>
  </div></main>;
}
