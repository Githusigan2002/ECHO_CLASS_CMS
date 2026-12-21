import React, { useMemo } from 'react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService } from '../../../services/superAdminDataService';
import { IconGlobe, IconStudent, IconCheck, IconGrade } from '../../../components/common/Icons';

const BLUE   = '#5B8DEF';
const GREEN  = '#2ECC71';
const ORANGE = '#F39C12';
const TEAL   = '#1ABC9C';

export const PlatformAnalyticsPage: React.FC = () => {
  const universities = useMemo(() => superAdminDataService.getUniversities(), []);

  const countryBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    universities.forEach(u => { counts[u.country] = (counts[u.country] || 0) + 1; });
    return Object.entries(counts).map(([country, count]) => ({ country, count }));
  }, [universities]);

  const totalStorageGB = universities.reduce((acc, u) => acc + u.storageUsedGB, 0);
  const totalMaxGB     = universities.reduce((acc, u) => acc + u.maxStorageGB, 0);

  const card: React.CSSProperties = {
    background: '#FFFFFF', border: '1px solid #EDF2F7',
    borderRadius: 14, padding: 22, boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
  };

  const kpis = [
    { label: 'Global Platform Uptime', value: '99.98%',   icon: <IconCheck size={18} />,   accent: GREEN,  iconBg: '#E6FAF0', sub: 'SLA Exceeded' },
    { label: 'API Requests (24h)',      value: '1.42M',    icon: <IconGrade size={18} />,   accent: BLUE,   iconBg: '#EBF2FF', sub: 'Avg 8ms latency' },
    { label: 'Cloud Storage',   value: `${totalStorageGB}/${totalMaxGB} GB`, icon: <IconGlobe size={18} />, accent: ORANGE, iconBg: '#FEF6E4', sub: `${Math.round((totalStorageGB / totalMaxGB) * 100)}% allocated` },
    { label: 'Tenant Countries', value: `${countryBreakdown.length}`,        icon: <IconStudent size={18} />, accent: TEAL, iconBg: '#E4FAF5', sub: 'Global presence' },
  ];

  const barColors = [BLUE, TEAL, ORANGE, GREEN, '#9B59B6'];

  return (
    <SuperAdminLayout title="Platform Analytics">
      <div style={{ padding: '24px 28px', background: '#F4F7FC', minHeight: '100%' }}>

        {/* Page header */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: '0.72rem', color: '#A0AEC0', fontWeight: 600, marginBottom: 4 }}>
            Platform Governance › Analytics
          </div>
          <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.35rem', color: '#1A202C' }}>
            Platform Performance & Usage Analytics
          </div>
          <div style={{ fontSize: '0.82rem', color: '#718096', marginTop: 3 }}>
            Global metrics for university adoption, DAU, storage usage, API traffic, and system uptime
          </div>
        </div>

        {/* KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 24 }}>
          {kpis.map(s => (
            <div key={s.label} style={{ ...card, padding: 18, borderTop: `3px solid ${s.accent}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#A0AEC0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.4rem', color: '#1A202C', marginTop: 4 }}>{s.value}</div>
                  <div style={{ fontSize: '0.68rem', color: '#A0AEC0', marginTop: 4 }}>{s.sub}</div>
                </div>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: s.iconBg, color: s.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {s.icon}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Charts Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
          {/* Universities by Country */}
          <div style={card}>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1rem', color: '#1A202C', marginBottom: 16 }}>
              Universities by Country
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {countryBreakdown.map((item, i) => (
                <div key={item.country}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: '0.82rem', fontWeight: 600, color: '#2D3748' }}>
                    <span>{item.country}</span>
                    <span style={{ color: '#718096', fontWeight: 500 }}>{item.count} ({Math.round((item.count / universities.length) * 100)}%)</span>
                  </div>
                  <div style={{ width: '100%', height: 7, background: '#F0F4F8', borderRadius: 4 }}>
                    <div style={{
                      width: `${(item.count / universities.length) * 100}%`,
                      height: '100%',
                      background: barColors[i % barColors.length],
                      borderRadius: 4,
                      transition: 'width 0.4s ease',
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Most Active Universities */}
          <div style={card}>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1rem', color: '#1A202C', marginBottom: 16 }}>
              Most Active Universities
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {universities.slice(0, 4).map((u, i) => (
                <div key={u.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '10px 12px', background: '#F7FAFC', borderRadius: 9, border: '1px solid #EDF2F7',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{
                      width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                      background: [('#EBF2FF'), ('#E6FAF0'), ('#FEF6E4'), ('#F3EEFF')][i],
                      color: [BLUE, GREEN, ORANGE, '#9B59B6'][i],
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '0.72rem', fontWeight: 700,
                    }}>
                      {u.code.substring(0, 2)}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.83rem', color: '#2D3748' }}>{u.name}</div>
                      <div style={{ fontSize: '0.7rem', color: '#A0AEC0' }}>{u.country} · {u.subscriptionPlan}</div>
                    </div>
                  </div>
                  <span style={{ background: '#E6FAF0', color: '#27AE60', fontSize: '0.68rem', fontWeight: 700, padding: '3px 10px', borderRadius: 999 }}>
                    {u.totalStudents.toLocaleString()} Students
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
};
