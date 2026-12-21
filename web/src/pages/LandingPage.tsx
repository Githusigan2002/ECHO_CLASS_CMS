import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ClipboardCheck, FolderOpen, ShieldCheck, Bell, BarChart3 } from 'lucide-react';
import brandLogo from '../assets/echo-class-logo.png';
import './LandingPage.css';

const features = [
  [CalendarDays, 'Teaching and timetables', 'Manage teaching allocations and scheduled sessions with lecturer, class and room conflict checks.'],
  [ClipboardCheck, 'Session attendance', 'Lecturers record roster attendance and retain reasoned corrections. Students review their own records.'],
  [FolderOpen, 'Coursework and private files', 'Publish assignments, practical exercises and resources. Submit permitted work with authenticated file access.'],
  [BarChart3, 'Assessment and reports', 'Keep drafts private, explicitly release results and export authorized academic reports.'],
  [ShieldCheck, 'Feedback and student concerns', 'Submit eligible anonymous teaching feedback. Private concerns are restricted to their reporter and designated university handlers.'],
  [Bell, 'In-app notifications', 'Receive permitted notices and updates, open their source and keep read or unread status across visits.'],
] as const;
const roles = {
  student: ['Student portal', 'Review your timetable and attendance, submit coursework, see released results and contact your university through private concerns.'],
  lecturer: ['Lecturer workspace', 'Work with assigned classes, record attendance, publish learning materials and assess and release student work.'],
  admin: ['University administration', 'Manage your university hierarchy, linked accounts, teaching setup, announcements and academic oversight. Case access requires a designated-handler grant.'],
} as const;
const faqs = [
  ['How do I get an account?', 'Your university or platform administrator provisions your account. Use the credentials provided through your university’s approved handoff process.'],
  ['Can I use a phone or tablet?', 'The web portals adapt to smaller browser screens. Use your browser to sign in; this website does not provide native app downloads.'],
  ['Who can see my feedback or private concern?', 'Anonymous teaching feedback follows eligibility and moderation rules. Lecturers see final ratings only after the period closes and five or more responses are approved. Private concerns retain your reporter identity and are restricted to you and designated handlers.'],
  ['When can I see my results?', 'Assessment drafts remain private. Your own result becomes available after an authorized lecturer explicitly releases it.'],
];
export function LandingPage() {
  const [role, setRole] = useState<keyof typeof roles>('student');
  return <div className="landing-page">
    <a className="academic-skip" href="#landing-content">Skip to content</a>
    <div className="landing-container">
      <header className="landing-nav"><div className="landing-nav-inner">
        <Link to="/" className="landing-brand"><img className="brand-icon-box" src={brandLogo} alt="" width={42} height={42} /><span className="brand-text">ECHO CLASS</span></Link>
        <nav aria-label="Public navigation"><ul className="nav-links"><li><a href="#features">Features</a></li><li><a href="#solutions">Portals</a></li><li><a href="#faq">FAQ</a></li></ul></nav>
        <Link to="/login" className="btn-nav-primary">Sign in <ArrowRight size={16} aria-hidden="true" /></Link>
      </div></header>
      <main id="landing-content" tabIndex={-1}>
        <section className="hero-section">
          <h1 className="hero-title">Your university,<br /><span className="landing-accent-text">connected through learning</span></h1>
          <p className="hero-subtitle">Teaching, attendance, coursework and university communication in one place. A dedicated web portal for each role, with access managed by your university.</p>
          <div className="hero-ctas"><Link to="/login" className="btn-hero-primary">Open your portal <ArrowRight size={18} aria-hidden="true" /></Link><a href="#features" className="btn-hero-secondary">Explore features</a></div>
        </section>
        <section id="features" className="features-section" aria-labelledby="features-title">
          <div className="section-header"><h2 id="features-title" className="section-title">Tools for everyday university work</h2><p className="section-subtitle">Available through the web, with permissions for your role and university.</p></div>
          <div className="features-grid">{features.map(([Icon, title, description]) => <article className="feature-card" key={title}><div className="feature-icon-wrapper"><Icon size={26} aria-hidden="true" /></div><h3>{title}</h3><p>{description}</p></article>)}</div>
        </section>
        <section id="solutions" className="solutions-section" aria-labelledby="solutions-title">
          <div className="section-header"><h2 id="solutions-title" className="section-title">A workspace for your role</h2></div>
          <div className="solution-tabs" role="group" aria-label="Explore portals">{Object.entries(roles).map(([key, [name]]) => <button key={key} className={role === key ? 'solution-tab active' : 'solution-tab'} aria-pressed={role === key} onClick={() => setRole(key as keyof typeof roles)}>{name}</button>)}</div>
          <div className="solution-card-body" aria-live="polite"><div className="solution-info"><h3>{roles[role][0]}</h3><p>{roles[role][1]}</p></div></div>
        </section>
        <section id="faq" className="faq-section" aria-labelledby="faq-title">
          <div className="section-header"><h2 id="faq-title" className="section-title">Before you sign in</h2></div>
          <div className="release-faq">{faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
        </section>
      </main>
    </div>
    <footer className="landing-footer"><div className="footer-inner-container"><div className="footer-bottom"><span>© {new Date().getFullYear()} ECHO CLASS</span><Link to="/maintenance">Service status</Link><Link to="/login">Sign in</Link></div></div></footer>
  </div>;
}
