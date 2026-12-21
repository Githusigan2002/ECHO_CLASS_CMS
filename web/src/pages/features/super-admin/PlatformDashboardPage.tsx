import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { superAdminDataService } from '../../../services/superAdminDataService';
import {
  IconUniversity, IconCheck, IconStudent, IconLecturer,
  IconPlus, IconGlobe, IconShield
} from '../../../components/common/Icons';

// Mini Bar Sparkline
const MiniSparkline: React.FC<{ data: number[]; color: string; height?: number }> = ({ data, color, height = 36 }) => {
  const max = Math.max(...data);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height }}>
      {data.map((v, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: `${(v / max) * 100}%`,
            background: color,
            borderRadius: '3px 3px 0 0',
            opacity: i === data.length - 1 ? 1 : 0.2 + (i / data.length) * 0.65,
          }}
        />
      ))}
    </div>
  );
};

// Donut ring — matches the "75% Grades Completed" circle in the image
const DonutRing: React.FC<{ pct: number; color: string; size?: number; stroke?: number }> = ({
  pct, color, size = 80, stroke = 8
}) => {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F0F2F7" strokeWidth={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth={stroke}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
      />
    </svg>
  );
};

export const PlatformDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const universities = useMemo(() => superAdminDataService.getUniversities(), []);
  const admins = useMemo(() => superAdminDataService.getAdmins(), []);
  const auditLogs = useMemo(() => superAdminDataService.getAuditLogs(), []);

  const totalUnivs = universities.length;
  const activeUnivs = universities.filter(u => u.status === 'Active').length;
  const pendingUnivs = universities.filter(u => u.status === 'Pending').length;
  const totalAdmins = admins.length;
  const totalUsers = universities.reduce((acc, u) => acc + u.totalStudents + u.totalLecturers, 0);
  const activePct = Math.round((activeUnivs / (totalUnivs || 1)) * 100);

  const pendingList = universities.filter(u => u.status === 'Pending');

  // Colors pulled from the reference image
  const BLUE = '#5B8DEF';
  const GREEN = '#2ECC71';
  const ORANGE = '#F39C12';
  const PURPLE = '#9B59B6';
  const TEAL = '#1ABC9C';

  const kpis = [
    { label: 'Total Universities', value: totalUnivs, icon: <IconUniversity size={18} />, accent: BLUE, iconBg: '#EBF2FF', path: '/super-admin/universities', sub: 'SaaS Tenants' },
    { label: 'Active Universities', value: activeUnivs, icon: <IconCheck size={18} />, accent: GREEN, iconBg: '#E6FAF0', path: '/super-admin/universities', sub: `${activePct}% Operational` },
    { label: 'Pending Registrations', value: pendingUnivs, icon: <IconGlobe size={18} />, accent: ORANGE, iconBg: '#FEF6E4', path: '/super-admin/universities?filter=Pending', sub: 'Action required' },
    { label: 'University Admins', value: totalAdmins, icon: <IconLecturer size={18} />, accent: PURPLE, iconBg: '#F3EEFF', path: '/super-admin/administrators', sub: 'Assigned accounts' },
    { label: 'Total Users', value: totalUsers.toLocaleString(), icon: <IconStudent size={18} />, accent: TEAL, iconBg: '#E4FAF5', path: '/super-admin/universities', sub: 'Across all tenants' },
    { label: 'Platform Security', value: '100%', icon: <IconShield size={18} />, accent: GREEN, iconBg: '#E6FAF0', path: '/super-admin/audit-logs', sub: 'All systems nominal' },
  ];

  // Card / section shared styles
  const card: React.CSSProperties = {
    background: '#FFFFFF',
    border: '1px solid #EDF2F7',
    borderRadius: 14,
    padding: 22,
    boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
  };

  return (
    <SuperAdminLayout title="Platform Dashboard">
      <div style={{ padding: '24px 28px', background: '#F4F7FC', minHeight: '100%' }}>

        <div style={{
          ...card,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginBottom: 24, padding: '20px 26px',
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
              <span style={{
                background: '#EBF2FF', color: BLUE,
                fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.07em',
                padding: '3px 10px', borderRadius: 999,
              }}>
                EXECUTIVE SAAS DASHBOARD
              </span>
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                background: '#E6FAF0', color: '#27AE60',
                fontSize: '0.68rem', fontWeight: 700,
                padding: '3px 10px', borderRadius: 999,
              }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: GREEN, display: 'inline-block' }} />
                System Healthy
              </span>
            </div>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.35rem', color: '#1A202C', letterSpacing: '-0.01em' }}>
              Multi-Tenant SaaS Platform Overview
            </div>
            <div style={{ fontSize: '0.82rem', color: '#718096', marginTop: 3 }}>
              Real-time metrics, university tenant growth, pending approvals, and operational health.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
            <button
              onClick={() => navigate('/super-admin/administrators')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '8px 16px', background: '#FFFFFF', color: '#4A5568',
                border: '1px solid #E2E8F0', borderRadius: 9,
                fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
              }}
            >
              <IconPlus size={13} /> Add Admin
            </button>
            <button
              onClick={() => navigate('/super-admin/universities/register')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '8px 18px', background: BLUE, color: '#FFFFFF',
                border: 'none', borderRadius: 9,
                fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
                boxShadow: '0 2px 10px rgba(91,141,239,0.35)',
              }}
            >
              <IconPlus size={13} /> Register University
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 14, marginBottom: 24 }}>
          {kpis.map(kpi => (
            <div
              key={kpi.label}
              onClick={() => navigate(kpi.path)}
              style={{
                ...card, cursor: 'pointer', padding: 18,
                transition: 'transform 0.18s ease, box-shadow 0.18s ease',
                borderTop: `3px solid ${kpi.accent}`,
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)';
                (e.currentTarget as HTMLDivElement).style.boxShadow = '0 3px 8px rgba(0,0,0,0.07)';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLDivElement).style.transform = 'none';
                (e.currentTarget as HTMLDivElement).style.boxShadow = '0 1px 4px rgba(0,0,0,0.04)';
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#A0AEC0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {kpi.label}
                  </div>
                  <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.5rem', color: '#1A202C', marginTop: 4, lineHeight: 1 }}>
                    {kpi.value}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#A0AEC0', marginTop: 5 }}>{kpi.sub}</div>
                </div>
                <div style={{
                  width: 36, height: 36, borderRadius: 10,
                  background: kpi.iconBg, color: kpi.accent,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  {kpi.icon}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20, marginBottom: 24 }}>

          {/* Growth Charts + Donut */}
          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1rem', color: '#1A202C' }}>
                  Platform Growth Trends
                </div>
                <div style={{ fontSize: '0.76rem', color: '#718096', marginTop: 2 }}>
                  University tenant adoption & daily active users (Jan – Aug 2026)
                </div>
              </div>
              <span style={{ background: '#EBF2FF', color: BLUE, fontSize: '0.68rem', fontWeight: 700, padding: '3px 10px', borderRadius: 999 }}>
                Live Metrics
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24, alignItems: 'end' }}>
              {/* Sparkline 1 */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#4A5568' }}>University Growth</span>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: GREEN }}>+120%</span>
                </div>
                <MiniSparkline data={[1, 2, 2, 3, 4, 4, 5, 6]} color={BLUE} height={56} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
                  {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A'].map(m => (
                    <span key={m} style={{ fontSize: '0.58rem', color: '#A0AEC0' }}>{m}</span>
                  ))}
                </div>
              </div>
              {/* Sparkline 2 */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#4A5568' }}>Daily Active Users</span>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: TEAL }}>4,920</span>
                </div>
                <MiniSparkline data={[1200, 2100, 2900, 3400, 4100, 4600, 4920]} color={TEAL} height={56} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
                  {['J', 'F', 'M', 'A', 'M', 'J', 'J'].map(m => (
                    <span key={m} style={{ fontSize: '0.58rem', color: '#A0AEC0' }}>{m}</span>
                  ))}
                </div>
              </div>
              {/* Donut — like the "75% Grades Completed" circle in the image */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <DonutRing pct={activePct} color={GREEN} size={84} stroke={9} />
                  <div style={{ position: 'absolute', textAlign: 'center' }}>
                    <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.1rem', color: '#1A202C' }}>{activePct}%</div>
                  </div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#4A5568' }}>Active Rate</div>
                  <div style={{ fontSize: '0.64rem', color: '#A0AEC0', marginTop: 2 }}>{activeUnivs} of {totalUnivs} universities</div>
                </div>
              </div>
            </div>
          </div>

          {/* Platform Status */}
          <div style={card}>
            <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1rem', color: '#1A202C', marginBottom: 14 }}>
              Platform Uptime & Status
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { name: 'Core SaaS API Gateway', ping: '12ms', color: GREEN },
                { name: 'Multi-Tenant DB Router', ping: '8ms', color: GREEN },
                { name: 'AI Attendance Processor', ping: '42ms', color: GREEN },
                { name: 'Storage CDN Cluster', ping: '18ms', color: GREEN },
              ].map(item => (
                <div key={item.name} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '9px 12px', background: '#F7FAFC', borderRadius: 9,
                  border: '1px solid #EDF2F7',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: item.color, display: 'inline-block', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#2D3748' }}>{item.name}</div>
                      <div style={{ fontSize: '0.65rem', color: '#A0AEC0' }}>Latency: {item.ping}</div>
                    </div>
                  </div>
                  <span style={{ background: '#E6FAF0', color: '#27AE60', fontSize: '0.65rem', fontWeight: 700, padding: '2px 9px', borderRadius: 999 }}>
                    Operational
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>

          {/* Pending Approvals */}
          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1rem', color: '#1A202C' }}>
                  Pending University Approvals
                </div>
                <div style={{ fontSize: '0.75rem', color: '#718096', marginTop: 2 }}>
                  Registrations requiring Super Admin review
                </div>
              </div>
              <span style={{ background: '#FEF6E4', color: ORANGE, fontSize: '0.68rem', fontWeight: 700, padding: '3px 10px', borderRadius: 999 }}>
                {pendingList.length} Pending
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {pendingList.map(u => (
                <div key={u.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '12px 14px', background: '#F7FAFC', borderRadius: 10,
                  border: '1px solid #EDF2F7',
                }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#2D3748' }}>{u.name} ({u.code})</div>
                    <div style={{ fontSize: '0.72rem', color: '#A0AEC0', marginTop: 2 }}>{u.city}, {u.country} · {u.subscriptionPlan}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => {
                        superAdminDataService.updateUniversity(u.id, { status: 'Active' });
                        navigate('/super-admin/universities');
                      }}
                      style={{
                        padding: '6px 14px', background: GREEN, color: '#FFFFFF',
                        border: 'none', borderRadius: 7, fontSize: '0.74rem', fontWeight: 600, cursor: 'pointer',
                      }}
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => navigate('/super-admin/universities')}
                      style={{
                        padding: '6px 14px', background: '#FFFFFF', color: '#718096',
                        border: '1px solid #E2E8F0', borderRadius: 7, fontSize: '0.74rem', cursor: 'pointer',
                      }}
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))}
              {pendingList.length === 0 && (
                <div style={{ textAlign: 'center', padding: '28px 0', color: '#A0AEC0' }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>All Registrations Approved ✓</div>
                  <div style={{ fontSize: '0.75rem' }}>No pending universities</div>
                </div>
              )}
            </div>
          </div>

          {/* Recent Audit Trail */}
          <div style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <div style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 700, fontSize: '1rem', color: '#1A202C' }}>
                  Recent Login & Audit Trail
                </div>
                <div style={{ fontSize: '0.75rem', color: '#718096', marginTop: 2 }}>
                  Real-time security logs across platform tenants
                </div>
              </div>
              <button
                onClick={() => navigate('/super-admin/audit-logs')}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '6px 12px', background: '#FFFFFF', color: '#718096',
                  border: '1px solid #E2E8F0', borderRadius: 7, fontSize: '0.74rem', cursor: 'pointer',
                }}
              >
                View All →
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {auditLogs.slice(0, 4).map((log, i) => {
                const statusColor = log.status === 'Success' ? GREEN : log.status === 'Warning' ? ORANGE : '#E53E3E';
                const statusBg = log.status === 'Success' ? '#E6FAF0' : log.status === 'Warning' ? '#FEF6E4' : '#FFF5F5';
                return (
                  <div key={log.id} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '10px 12px', background: '#F7FAFC', borderRadius: 9,
                    border: '1px solid #EDF2F7',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{
                        width: 30, height: 30, borderRadius: 8,
                        background: i % 2 === 0 ? '#EBF2FF' : '#F3EEFF',
                        color: i % 2 === 0 ? BLUE : PURPLE,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.7rem', fontWeight: 700, flexShrink: 0,
                      }}>
                        {log.user?.charAt(0).toUpperCase() ?? '?'}
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#2D3748' }}>{log.action}</div>
                        <div style={{ fontSize: '0.68rem', color: '#A0AEC0', marginTop: 1 }}>{log.user} · {log.ipAddress}</div>
                      </div>
                    </div>
                    <span style={{ background: statusBg, color: statusColor, fontSize: '0.64rem', fontWeight: 700, padding: '2px 9px', borderRadius: 999, flexShrink: 0 }}>
                      {log.timestamp.split(' ')[1]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      </div>
    </SuperAdminLayout>
  );
};
