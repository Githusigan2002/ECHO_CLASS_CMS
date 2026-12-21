import React, { useState } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';

export const SettingsPage: React.FC = () => {
  const [academicYear, setAcademicYear] = useState('2025/2026');
  const [aiSensitivity, setAiSensitivity] = useState('High (98%+ threshold)');
  const [success, setSuccess] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess('System settings updated successfully!');
    setTimeout(() => setSuccess(''), 3000);
  };

  return (
    <AdminLayout>
      <div className="animate-fade-in" style={{ maxWidth: '700px', margin: '0 auto' }}>
        <h1 className="heading" style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '24px' }}>
          Platform Settings & Configuration
        </h1>

        {success && <div className="alert-box alert-success animate-fade-in">{success}</div>}

        <div className="glass-card" style={{ padding: '32px', borderRadius: 'var(--radius-lg)' }}>
          <form onSubmit={handleSave}>
            <div className="input-group">
              <label className="input-label">Current Academic Year</label>
              <input type="text" className="form-input" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} required />
            </div>

            <div className="input-group">
              <label className="input-label">AI Biometric Verification Threshold</label>
              <select className="form-input" value={aiSensitivity} onChange={(e) => setAiSensitivity(e.target.value)}>
                <option value="High (98%+ threshold)">High (98%+ threshold)</option>
                <option value="Medium (95%+ threshold)">Medium (95%+ threshold)</option>
                <option value="Standard (90%+ threshold)">Standard (90%+ threshold)</option>
              </select>
            </div>

            <button type="submit" className="btn-primary" style={{ marginTop: '20px' }}>
              Save System Settings
            </button>
          </form>
        </div>
      </div>
    </AdminLayout>
  );
};
