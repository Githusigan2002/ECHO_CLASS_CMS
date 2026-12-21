import React, { useState } from 'react';
import { LecturerLayout } from '../../../layouts/LecturerLayout';
import { IconCheck } from '../../../components/common/Icons';

export const LecturerSettingsPage: React.FC = () => {
  const [subAlerts, setSubAlerts]     = useState(true);
  const [reminders, setReminders]     = useState(true);
  const [language, setLanguage]       = useState('English');
  const [saveDone, setSaveDone]       = useState(false);

  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveDone(true);
    setTimeout(() => setSaveDone(false), 3000);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <LecturerLayout title="Faculty Portal Settings">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Lecturer Console</span><span className="ent-breadcrumb-sep">›</span>
              <span>Settings</span>
            </div>
            <div className="ent-page-title">Faculty Settings & Preferences</div>
            <div className="ent-page-subtitle">Configure submission alert triggers, grading reminders, language, and connected devices</div>
          </div>
        </div>

        {saveDone && (
          <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid #16a34a', color: '#334155', padding: '10px 16px', borderRadius: 8, marginBottom: 20, fontSize: '0.875rem', fontWeight: 600 }}>
            Faculty account preferences saved successfully!
          </div>
        )}

        <form onSubmit={saveSettings} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 14, padding: 28, maxWidth: 680 }}>
          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155', marginBottom: 16 }}>1. Notification Preferences</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 24 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.875rem' }}>
              <input type="checkbox" checked={subAlerts} onChange={e => setSubAlerts(e.target.checked)} style={{ width: 18, height: 18 }} />
              <span>Email & In-App Alerts when a Student Submits Coursework</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: '0.875rem' }}>
              <input type="checkbox" checked={reminders} onChange={e => setReminders(e.target.checked)} style={{ width: 18, height: 18 }} />
              <span>Automated Attendance Submission Reminders after Class Sessions</span>
            </label>
          </div>

          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155', marginBottom: 16 }}>2. Language & Display</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>Portal Language</label>
              <select value={language} onChange={e => setLanguage(e.target.value)} style={inputStyle}>
                <option value="English">English (United States)</option>
                <option value="Sinhala">Sinhala (සිංහල)</option>
                <option value="Tamil">Tamil (தமிழ்)</option>
              </select>
            </div>
          </div>

          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155', marginBottom: 16 }}>3. Connected Active Sessions</div>
          <div style={{ padding: 14, background: 'var(--bg-element)', borderRadius: 10, marginBottom: 24 }}>
            <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>Chrome on Windows 11 (Faculty Office Desktop)</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>IP: 192.168.1.88 · Active Now</div>
          </div>

          <button type="submit" className="ent-primary-btn" style={{ background: '#2563eb' }}>
            <IconCheck size={14} /> Save Preferences
          </button>
        </form>
      </div>
    </LecturerLayout>
  );
};
