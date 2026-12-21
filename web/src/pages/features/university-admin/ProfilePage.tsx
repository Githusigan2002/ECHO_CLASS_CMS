import React, { useState } from 'react';
import { AdminLayout } from '../../../layouts/AdminLayout';

export const ProfilePage: React.FC = () => {
  const [name, setName] = useState('System Administrator');
  const [email, setEmail] = useState('admin@echoclass.edu');
  const [success, setSuccess] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccess('Profile updated successfully!');
    setTimeout(() => setSuccess(''), 3000);
  };

  return (
    <AdminLayout>
      <div className="animate-fade-in" style={{ maxWidth: '700px', margin: '0 auto' }}>
        <h1 className="heading" style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '24px' }}>
          Administrator Profile & Security
        </h1>

        {success && <div className="alert-box alert-success animate-fade-in">{success}</div>}

        <div className="glass-card" style={{ padding: '32px', borderRadius: 'var(--radius-lg)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '28px', padding: '20px', background: 'var(--bg-element)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)', color: '#334155', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.6rem' }}>
              AD
            </div>
            <div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 700 }}>{name}</h2>
              <div style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: 600 }}>Super Administrator</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{email}</div>
            </div>
          </div>

          <form onSubmit={handleSave}>
            <div className="input-group">
              <label className="input-label">Full Display Name</label>
              <input type="text" className="form-input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>

            <div className="input-group">
              <label className="input-label">Admin Email Address</label>
              <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>

            <button type="submit" className="btn-primary" style={{ marginTop: '20px' }}>
              Save Profile Changes
            </button>
          </form>
        </div>
      </div>
    </AdminLayout>
  );
};
