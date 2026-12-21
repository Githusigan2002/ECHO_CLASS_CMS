import React, { useState, useMemo } from 'react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService } from '../../../services/superAdminDataService';
import { IconFileText, IconSearch } from '../../../components/common/Icons';

const ORANGE = '#F39C12';

export const PlatformAuditLogsPage: React.FC = () => {
  const [logs]              = useState(() => superAdminDataService.getAuditLogs());
  const [search, setSearch]  = useState('');
  const [filterModule, setFilterModule] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  const filtered = useMemo(() => {
    return logs.filter(l => {
      const matchSearch =
        l.user.toLowerCase().includes(search.toLowerCase()) ||
        l.userEmail.toLowerCase().includes(search.toLowerCase()) ||
        l.university.toLowerCase().includes(search.toLowerCase()) ||
        l.action.toLowerCase().includes(search.toLowerCase()) ||
        l.ipAddress.includes(search);
      const matchModule = filterModule === 'All' || l.module === filterModule;
      const matchStatus = filterStatus === 'All' || l.status === filterStatus;
      return matchSearch && matchModule && matchStatus;
    });
  }, [logs, search, filterModule, filterStatus]);

  const statusStyle = (status: string) => {
    if (status === 'Success') return { bg: '#E6FAF0', color: '#27AE60' };
    if (status === 'Warning') return { bg: '#FEF6E4', color: ORANGE };
    return { bg: '#FFF5F5', color: '#E53E3E' };
  };

  const selectStyle: React.CSSProperties = {
    padding: '7px 12px', border: '1px solid #E2E8F0', borderRadius: 8,
    background: '#FFFFFF', color: '#4A5568', fontSize: '0.8rem', cursor: 'pointer', outline: 'none',
  };

  return (
    <SuperAdminLayout title="Platform Audit Logs">
      <div style={{ padding: '24px 28px', background: '#F4F7FC', minHeight: '100%' }}>

        {/* Page Header */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.72rem', color: '#A0AEC0', fontWeight: 600, marginBottom: 4 }}>
            Platform Governance › Audit Logs
          </div>
          <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.35rem', color: '#1A202C' }}>
            Global Audit & Security Log
          </div>
          <div style={{ fontSize: '0.82rem', color: '#718096', marginTop: 3 }}>
            Real-time searchable compliance trail of administrative events, login security, and system actions
          </div>
        </div>

        {/* Table Card */}
        <div style={{ background: '#FFFFFF', border: '1px solid #EDF2F7', borderRadius: 14, boxShadow: '0 1px 4px rgba(0,0,0,0.04)', overflow: 'hidden' }}>

          {/* Toolbar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: '1px solid #EDF2F7', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
              {/* Search */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#F7FAFC', border: '1px solid #E2E8F0', borderRadius: 9, padding: '7px 14px', minWidth: 280 }}>
                <IconSearch size={15} color="#A0AEC0" />
                <input
                  placeholder="Search user, action, IP, tenant..."
                  value={search} onChange={e => setSearch(e.target.value)}
                  style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '0.85rem', color: '#2D3748', width: '100%' }}
                />
              </div>
              <select value={filterModule} onChange={e => setFilterModule(e.target.value)} style={selectStyle}>
                <option value="All">All Modules</option>
                <option value="Universities">Universities</option>
                <option value="Administrators">Administrators</option>
                <option value="Security">Security</option>
                <option value="Billing">Billing</option>
                <option value="Announcements">Announcements</option>
              </select>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={selectStyle}>
                <option value="All">All Statuses</option>
                <option value="Success">Success</option>
                <option value="Warning">Warning</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
            <span style={{ fontSize: '0.78rem', color: '#A0AEC0' }}>{filtered.length} records</span>
          </div>

          {/* Table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#F7FAFC' }}>
                  {['Timestamp', 'User / Actor', 'University Tenant', 'Action', 'Module', 'IP Address', 'Status'].map(h => (
                    <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: '0.7rem', fontWeight: 700, color: '#A0AEC0', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid #EDF2F7', whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((l, i) => {
                  const s = statusStyle(l.status);
                  return (
                    <tr key={l.id} style={{ borderBottom: '1px solid #EDF2F7', background: i % 2 === 0 ? '#FFFFFF' : '#FAFBFC' }}>
                      <td style={{ padding: '10px 16px', fontFamily: 'monospace', fontSize: '0.78rem', color: '#A0AEC0', whiteSpace: 'nowrap' }}>{l.timestamp}</td>
                      <td style={{ padding: '10px 16px' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.83rem', color: '#2D3748' }}>{l.user}</div>
                        <div style={{ fontSize: '0.7rem', color: '#A0AEC0' }}>{l.userEmail}</div>
                      </td>
                      <td style={{ padding: '10px 16px' }}>
                        <span style={{ background: '#F0F4F8', color: '#4A5568', fontSize: '0.7rem', fontWeight: 600, padding: '3px 9px', borderRadius: 999 }}>
                          {l.university}
                        </span>
                      </td>
                      <td style={{ padding: '10px 16px', fontWeight: 600, fontSize: '0.83rem', color: '#2D3748' }}>{l.action}</td>
                      <td style={{ padding: '10px 16px' }}>
                        <span style={{ background: '#EBF2FF', color: '#5B8DEF', fontSize: '0.7rem', fontWeight: 600, padding: '3px 9px', borderRadius: 999 }}>
                          {l.module}
                        </span>
                      </td>
                      <td style={{ padding: '10px 16px', fontFamily: 'monospace', fontSize: '0.78rem', color: '#A0AEC0' }}>{l.ipAddress}</td>
                      <td style={{ padding: '10px 16px' }}>
                        <span style={{ background: s.bg, color: s.color, fontSize: '0.7rem', fontWeight: 700, padding: '3px 9px', borderRadius: 999 }}>
                          {l.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ padding: '48px 0', textAlign: 'center' }}>
                      <IconFileText size={28} color="#CBD5E0" />
                      <div style={{ marginTop: 10, fontSize: '0.85rem', color: '#A0AEC0', fontWeight: 600 }}>No audit logs matching filters</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
};
