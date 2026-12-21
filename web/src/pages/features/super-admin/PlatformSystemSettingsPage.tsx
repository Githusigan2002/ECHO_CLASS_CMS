import { ShieldCheck } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { SuperAdminLayout } from '../../../layouts/SuperAdminLayout';
import { apiClient, apiErrorMessage } from '../../../services/apiClient';
import { authService, getSession } from '../../../services/authService';
import { IconCheck } from '../../../components/common/Icons';

interface SystemConfigData {
  isMaintenanceMode: boolean;
  maintenanceMessage: string;
  updatedAt?: string;
}

export const PlatformSystemSettingsPage: React.FC = () => {
  const session = getSession();
  const [activeTab, setActiveTab] = useState<'security' | 'maintenance'>('security');

  // Maintenance mode — live from the API
  const [maintenanceConfig, setMaintenanceConfig] = useState<SystemConfigData>({
    isMaintenanceMode: false,
    maintenanceMessage: 'ECHO CLASS is currently undergoing scheduled maintenance. We will be back shortly.',
  });
  const [maintenanceLoading, setMaintenanceLoading] = useState(true);
  const [maintenanceToggling, setMaintenanceToggling] = useState(false);
  const [maintenanceError, setMaintenanceError] = useState('');
  const [maintenanceSuccess, setMaintenanceSuccess] = useState('');

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [remainingRecoveryCodes, setRemainingRecoveryCodes] = useState(0);
  const [twoFactorLoading, setTwoFactorLoading] = useState(true);
  const [twoFactorActionLoading, setTwoFactorActionLoading] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState('');
  const [twoFactorSuccess, setTwoFactorSuccess] = useState('');

  // 2FA Setup Modal State
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [setupStep, setSetupStep] = useState<1 | 2 | 3>(1);
  const [setupSecret, setSetupSecret] = useState('');
  const [setupQrCode, setSetupQrCode] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [generatedRecoveryCodes, setGeneratedRecoveryCodes] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // 2FA Disable Modal State
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableTotpCode, setDisableTotpCode] = useState('');

  // 2FA Regenerate Codes Modal State
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [regenPassword, setRegenPassword] = useState('');
  const [newRegenCodes, setNewRegenCodes] = useState<string[]>([]);

  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetch2FAStatus = async () => {
    setTwoFactorLoading(true);
    try {
      const res = await authService.get2FAStatus();
      if (!res.success || !res.data) throw new Error('Security status could not be loaded.');
      setTwoFactorError('');
      if (res.success && res.data) {
        setTwoFactorEnabled(res.data.twoFactorEnabled);
        setRemainingRecoveryCodes(res.data.remainingRecoveryCodes);
      }
    } catch (err) {
      setTwoFactorError(apiErrorMessage(err));
    } finally {
      setTwoFactorLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiClient.get<{ data: SystemConfigData }>('/admin/system-config');
        setMaintenanceConfig(res.data.data);
      } catch (err) {
        setMaintenanceError(apiErrorMessage(err));
      } finally {
        setMaintenanceLoading(false);
      }
    })();

    void authService.get2FAStatus().then(res => {
      if (!res.success || !res.data) throw new Error('Security status could not be loaded.');
      setTwoFactorEnabled(res.data.twoFactorEnabled);
      setRemainingRecoveryCodes(res.data.remainingRecoveryCodes);
    }).catch(err => setTwoFactorError(apiErrorMessage(err)))
      .finally(() => setTwoFactorLoading(false));
  }, []);



  // Auto-dismiss success messages after 4s
  useEffect(() => {
    if (!maintenanceSuccess && !twoFactorSuccess) return;
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    successTimerRef.current = setTimeout(() => {
      setMaintenanceSuccess('');
      setTwoFactorSuccess('');
    }, 4000);
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, [maintenanceSuccess, twoFactorSuccess]);

  const handleToggleMaintenance = async (newValue: boolean) => {
    setMaintenanceToggling(true);
    setMaintenanceError('');
    setMaintenanceSuccess('');
    try {
      const res = await apiClient.post<{ data: SystemConfigData; message: string }>('/admin/toggle-maintenance', {
        isMaintenanceMode: newValue,
        maintenanceMessage: maintenanceConfig.maintenanceMessage,
      });
      setMaintenanceConfig(res.data.data);
      setMaintenanceSuccess(res.data.message);
    } catch (err) {
      setMaintenanceError(apiErrorMessage(err));
    } finally {
      setMaintenanceToggling(false);
    }
  };

  const handleSaveMaintenanceMessage = async () => {
    setMaintenanceToggling(true);
    setMaintenanceError('');
    try {
      const res = await apiClient.post<{ data: SystemConfigData; message: string }>('/admin/toggle-maintenance', {
        isMaintenanceMode: maintenanceConfig.isMaintenanceMode,
        maintenanceMessage: maintenanceConfig.maintenanceMessage,
      });
      setMaintenanceConfig(res.data.data);
      setMaintenanceSuccess('Maintenance message updated.');
    } catch (err) {
      setMaintenanceError(apiErrorMessage(err));
    } finally {
      setMaintenanceToggling(false);
    }
  };

  const handleStart2FASetup = async () => {
    setTwoFactorActionLoading(true);
    setTwoFactorError('');
    try {
      const res = await authService.setup2FA();
      if (res.success && res.data) {
        setSetupSecret(res.data.secret);
        setSetupQrCode(res.data.qrCode);
        setSetupStep(1);
        setVerificationCode('');
        setGeneratedRecoveryCodes([]);
        setCopiedKey(false);
        setCopiedCodes(false);
        setShowSetupModal(true);
      }
    } catch (err) {
      setTwoFactorError(apiErrorMessage(err));
    } finally {
      setTwoFactorActionLoading(false);
    }
  };

  const handleConfirm2FAEnable = async () => {
    if (!verificationCode.trim()) {
      setTwoFactorError('Please enter the 6-digit code from your authenticator app.');
      return;
    }

    setTwoFactorActionLoading(true);
    setTwoFactorError('');
    try {
      const res = await authService.enable2FA(verificationCode);
      if (res.success && res.data) {
        setTwoFactorEnabled(true);
        setGeneratedRecoveryCodes(res.data.recoveryCodes);
        setRemainingRecoveryCodes(res.data.recoveryCodes.length);
        setSetupStep(3); // Show recovery codes
        setTwoFactorSuccess('Two-Factor Authentication activated successfully!');
      }
    } catch (err) {
      setTwoFactorError(apiErrorMessage(err));
    } finally {
      setTwoFactorActionLoading(false);
    }
  };

  const handleConfirm2FADisable = async () => {
    if (!disablePassword.trim() && !disableTotpCode.trim()) {
      setTwoFactorError('Please provide your password or 6-digit code to disable 2FA.');
      return;
    }

    setTwoFactorActionLoading(true);
    setTwoFactorError('');
    try {
      const res = await authService.disable2FA({
        password: disablePassword.trim() || undefined,
        code: disableTotpCode.trim() || undefined,
      });
      if (res.success) {
        setTwoFactorEnabled(false);
        setRemainingRecoveryCodes(0);
        setShowDisableModal(false);
        setDisablePassword('');
        setDisableTotpCode('');
        setTwoFactorSuccess('Two-Factor Authentication has been disabled.');
      }
    } catch (err) {
      setTwoFactorError(apiErrorMessage(err));
    } finally {
      setTwoFactorActionLoading(false);
    }
  };

  const handleRegenerateCodes = async () => {
    if (!regenPassword.trim()) {
      setTwoFactorError('Please enter your account password.');
      return;
    }

    setTwoFactorActionLoading(true);
    setTwoFactorError('');
    try {
      const res = await authService.regenerateRecoveryCodes(regenPassword);
      if (res.success && res.data) {
        setNewRegenCodes(res.data.recoveryCodes);
        setRemainingRecoveryCodes(res.data.recoveryCodes.length);
        setTwoFactorSuccess('New recovery codes generated.');
      }
    } catch (err) {
      setTwoFactorError(apiErrorMessage(err));
    } finally {
      setTwoFactorActionLoading(false);
    }
  };

  const copyToClipboard = (text: string, setCopiedState: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setCopiedState(true);
    setTimeout(() => setCopiedState(false), 2000);
  };

  const downloadCodesAsFile = (codes: string[]) => {
    const element = document.createElement('a');
    const file = new Blob([`ECHO CLASS - 2FA Recovery Codes\nGenerated on: ${new Date().toISOString()}\n\n${codes.join('\n')}\n\n* Keep these codes secret and in a safe place. Each code can be used once.`], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `echoclass-recovery-codes-${Date.now()}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '10px 14px', border: '1px solid var(--border)',
    borderRadius: 8, background: 'var(--bg-element)', color: 'var(--text-primary)',
    fontSize: '0.875rem', outline: 'none', fontFamily: 'inherit',
  };

  return (
    <SuperAdminLayout title="System Settings">
      <div style={{ padding: '24px 28px' }}>
        <div className="ent-page-header">
          <div>
            <div className="ent-breadcrumb">
              <span>Platform Governance</span><span className="ent-breadcrumb-sep">›</span>
              <span>Settings</span>
            </div>
            <div className="ent-page-title">Platform System Configuration</div>
            <div className="ent-page-subtitle">Manage your account's two-factor authentication and platform maintenance mode</div>
          </div>
        </div>

        {/* Tab Selection */}
        <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid var(--border)', marginBottom: 24, flexWrap: 'wrap' }}>
          {([
            { id: 'security', label: 'Security & 2FA' },
            { id: 'maintenance', label: 'Maintenance' },
          ] as const).map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '10px 16px', border: 'none', background: 'transparent',
                borderBottom: activeTab === tab.id ? '2px solid var(--brand-primary)' : '2px solid transparent',
                color: activeTab === tab.id ? 'var(--brand-primary)' : 'var(--text-muted)',
                fontWeight: activeTab === tab.id ? 700 : 500, fontSize: '0.85rem', cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="sa-settings-card">



          {activeTab === 'security' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
              {twoFactorError && (
                <div className="sa-error" role="alert" style={{ padding: '12px 16px', background: 'var(--sa-danger-bg)', border: '1px solid var(--sa-danger-border)', borderRadius: 10, color: 'var(--text-primary)', fontSize: '0.85rem', fontWeight: 600 }}>
                  {twoFactorError}
                  <button type="button" className="ent-secondary-btn" disabled={twoFactorLoading} onClick={() => void fetch2FAStatus()} style={{ marginLeft: 12 }}>Retry</button>
                </div>
              )}
              {twoFactorSuccess && (
                <div className="sa-success" role="status" style={{ padding: '12px 16px', background: 'var(--sa-success-bg)', border: '1px solid var(--sa-success-border)', borderRadius: 10, color: 'var(--text-primary)', fontSize: '0.85rem', fontWeight: 600 }}>
                  {twoFactorSuccess}
                </div>
              )}

              <div style={{
                padding: 24,
                background: twoFactorEnabled ? 'var(--sa-success-bg)' : 'var(--sa-info-bg)',
                border: `1px solid ${twoFactorEnabled ? 'var(--sa-success-border)' : 'var(--sa-info-border)'}`,
                borderRadius: 16,
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap' }}>
                  <div className="sa-security-copy" style={{ flex: 1, minWidth: 260 }}>
                    <div className="sa-setting-title" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                      
                      <span style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                        Super Admin Two-Factor Authentication (TOTP)
                      </span>
                      <span style={{
                        padding: '3px 10px', borderRadius: 16, fontSize: '0.7rem', fontWeight: 700,
                        background: twoFactorEnabled ? 'var(--sa-success-bg)' : 'var(--sa-info-bg)',
                        color: twoFactorEnabled ? 'var(--sa-success)' : 'var(--brand-primary)',
                      }}>
                        {twoFactorLoading ? 'LOADING' : twoFactorError ? 'UNAVAILABLE' : twoFactorEnabled ? 'ACTIVE & PROTECTED' : 'DISABLED'}
                      </span>
                    </div>

                    <p style={{ fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: '0 0 12px' }}>
                      {twoFactorEnabled
                        ? `Two-Factor Authentication is active for your Super Admin account. A 6-digit code from your authenticator app is required at login. You have ${remainingRecoveryCodes} single-use backup recovery codes remaining.`
                        : 'Secure your Super Admin account with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password). Each login will require your password plus a time-based 6-digit code.'}
                    </p>

                    {twoFactorEnabled && (
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
                        <button
                          className="ent-secondary-btn"
                          style={{ fontSize: '0.8rem', padding: '6px 14px' }}
                          onClick={() => {
                            setRegenPassword('');
                            setNewRegenCodes([]);
                            setTwoFactorError('');
                            setShowRegenModal(true);
                          }}
                        >
                          Manage Recovery Codes
                        </button>
                        <button
                          style={{
                            padding: '6px 14px', borderRadius: 8, border: '1px solid var(--sa-danger-border)',
                            background: 'var(--sa-danger-bg)', color: 'var(--text-primary)', fontSize: '0.8rem',
                            fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit'
                          }}
                          onClick={() => {
                            setDisablePassword('');
                            setDisableTotpCode('');
                            setTwoFactorError('');
                            setShowDisableModal(true);
                          }}
                        >
                          Disable 2FA
                        </button>
                      </div>
                    )}
                  </div>

                  {!twoFactorEnabled && (
                    <button
                      disabled={twoFactorLoading || twoFactorActionLoading || Boolean(twoFactorError)}
                      onClick={() => void handleStart2FASetup()}
                      className="ent-primary-btn"
                      style={{
                        background: 'var(--brand-primary)', padding: '10px 20px', borderRadius: 10,
                        fontWeight: 700, fontSize: '0.85rem', flexShrink: 0,
                      }}
                    >
                      {twoFactorLoading ? 'Loading security status...' : twoFactorActionLoading ? 'Setting up...' : 'Enable 2FA Now'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}





          {activeTab === 'maintenance' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Logged in as <strong>{session?.name || session?.email}</strong> — super admin bypass is always active for your account.
              </div>

              {maintenanceError && (
                <div className="sa-error" role="alert" style={{ padding: '12px 16px', background: 'var(--sa-danger-bg)', border: '1px solid var(--sa-danger-border)', borderRadius: 10, color: 'var(--text-primary)', fontSize: '0.85rem', fontWeight: 600 }}>
                  {maintenanceError}
                </div>
              )}
              {maintenanceSuccess && (
                <div className="sa-success" role="status" style={{ padding: '12px 16px', background: 'var(--sa-success-bg)', border: '1px solid var(--sa-success-border)', borderRadius: 10, color: 'var(--text-primary)', fontSize: '0.85rem', fontWeight: 600 }}>
                  {maintenanceSuccess}
                </div>
              )}

              {/* Main toggle card */}
              <div style={{
                padding: 24,
                background: maintenanceConfig.isMaintenanceMode ? 'var(--sa-danger-bg)' : 'var(--sa-success-bg)',
                border: `1px solid ${maintenanceConfig.isMaintenanceMode ? 'var(--sa-danger-border)' : 'var(--sa-success-border)'}`,
                borderRadius: 16,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                      
                      <span style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-primary)' }}>Platform Maintenance Mode</span>
                      <span style={{
                        padding: '3px 10px', borderRadius: 16, fontSize: '0.7rem', fontWeight: 700,
                        background: maintenanceConfig.isMaintenanceMode ? 'var(--sa-danger-bg)' : 'var(--sa-success-bg)',
                        color: maintenanceConfig.isMaintenanceMode ? 'var(--sa-danger)' : 'var(--sa-success)',
                      }}>
                        {maintenanceConfig.isMaintenanceMode ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                      {maintenanceConfig.isMaintenanceMode
                        ? 'Non-admin users are currently blocked and see the maintenance screen. You can still access all areas.'
                        : 'Maintenance is disabled. Enabling it pauses access for university admins, lecturers, and students.'}
                    </div>
                    {maintenanceConfig.updatedAt && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>
                        Last updated: {new Date(maintenanceConfig.updatedAt).toLocaleString()}
                      </div>
                    )}
                  </div>

                  {/* Toggle Switch */}
                  <button
                    role="switch"
                    aria-label="Maintenance mode"
                    aria-checked={maintenanceConfig.isMaintenanceMode}
                    disabled={maintenanceLoading || maintenanceToggling}
                    onClick={() => void handleToggleMaintenance(!maintenanceConfig.isMaintenanceMode)}
                    style={{
                      flexShrink: 0,
                      position: 'relative', width: 60, height: 32, borderRadius: 16,
                      background: maintenanceConfig.isMaintenanceMode ? 'var(--sa-danger)' : 'var(--border-strong)',
                      border: 'none', cursor: maintenanceToggling || maintenanceLoading ? 'not-allowed' : 'pointer',
                      transition: 'background 0.3s ease', opacity: maintenanceLoading ? 0.6 : 1,
                    }}
                    title={maintenanceConfig.isMaintenanceMode ? 'Click to deactivate maintenance mode' : 'Click to activate maintenance mode'}
                  >
                    <span style={{
                      position: 'absolute', top: 4, left: maintenanceConfig.isMaintenanceMode ? 32 : 4,
                      width: 24, height: 24, borderRadius: '50%', background: '#fff',
                      transition: 'left 0.3s ease', boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10,
                    }}>
                      {maintenanceToggling ? '…' : ''}
                    </span>
                  </button>
                </div>
              </div>

              {/* Maintenance message editor */}
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  Maintenance Message (shown to users on the maintenance screen)
                </label>
                <textarea
                  rows={4}
                  value={maintenanceConfig.maintenanceMessage}
                  onChange={e => setMaintenanceConfig(p => ({ ...p, maintenanceMessage: e.target.value }))}
                  style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
                  placeholder="Enter the message users will see during maintenance..."
                />
                <button
                  className="ent-secondary-btn"
                  style={{ marginTop: 10 }}
                  disabled={maintenanceToggling}
                  onClick={() => void handleSaveMaintenanceMessage()}
                >
                  <IconCheck size={13} /> Update Message
                </button>
              </div>

              {/* Info box */}
              <div style={{ padding: '14px 18px', background: 'var(--sa-info-bg)', border: '1px solid var(--sa-info-border)', borderRadius: 10, fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <strong style={{ color: 'var(--text-primary)' }}>How it works:</strong><br />
                When maintenance mode is <strong>active</strong>, all API calls from university admins, lecturers, and students return HTTP 503. Their browsers automatically redirect to the maintenance screen. Super admins bypass this restriction and can access the full platform normally.
              </div>
            </div>
          )}
        </div>
      </div>

      {showSetupModal && (
        <div className="sa-modal-backdrop" style={{
          position: 'fixed', inset: 0, background: 'var(--sa-backdrop)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20,
        }}>
          <div className="sa-dialog" role="dialog" aria-modal="true" aria-label="Account security" style={{
            background: 'var(--bg-card)', borderRadius: 16, padding: 32, maxWidth: 500, width: '100%',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', maxHeight: '90vh', overflowY: 'auto',
          }}>
            {setupStep === 1 && (
              <div>
                <div style={{ textAlign: 'center', marginBottom: 20 }}>
                  <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--sa-info-bg)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: 24 }}><ShieldCheck size={24} aria-hidden="true" /></div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 6px' }}>
                    Set Up Authenticator App
                  </h3>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-primary)', margin: 0 }}>
                    Scan the QR code with Google Authenticator, Microsoft Authenticator, or 1Password.
                  </p>
                </div>

                {/* QR Code */}
                {setupQrCode && (
                  <div style={{ textAlign: 'center', margin: '20px 0', padding: 16, background: 'var(--bg-element)', borderRadius: 16, border: '1px solid var(--border)' }}>
                    <img src={setupQrCode} alt="TOTP QR Code" style={{ width: 190, height: 190, background: '#fff', display: 'block', margin: '0 auto', borderRadius: 8 }} />
                    <div style={{ marginTop: 12, fontSize: '0.75rem', color: 'var(--text-primary)' }}>
                      Can't scan? Enter key manually:
                    </div>
                    <div style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6,
                      background: 'var(--bg-card)', padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border)',
                    }}>
                      <code style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.1em' }}>
                        {setupSecret}
                      </code>
                      <button
                        onClick={() => copyToClipboard(setupSecret, setCopiedKey)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 700 }}
                      >
                        {copiedKey ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                  <button
                    className="ent-secondary-btn"
                    style={{ flex: 1 }}
                    onClick={() => setShowSetupModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="ent-primary-btn"
                    style={{ flex: 2, background: 'var(--brand-primary)' }}
                    onClick={() => setSetupStep(2)}
                  >
                    Next: Enter Code →
                  </button>
                </div>
              </div>
            )}

            {setupStep === 2 && (
              <div>
                <div style={{ textAlign: 'center', marginBottom: 20 }}>
                  <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--sa-info-bg)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: 24 }}><ShieldCheck size={24} aria-hidden="true" /></div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 6px' }}>
                    Verify 6-Digit Code
                  </h3>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-primary)', margin: 0 }}>
                    Enter the current 6-digit verification code displayed in your authenticator app.
                  </p>
                </div>

                {twoFactorError && (
                  <div className="sa-error" role="alert" style={{ padding: '10px 14px', background: 'var(--sa-danger-bg)', border: '1px solid var(--sa-danger-border)', borderRadius: 8, color: 'var(--text-primary)', fontSize: '0.83rem', fontWeight: 600, marginBottom: 16 }}>
                    {twoFactorError}
                  <button type="button" className="ent-secondary-btn" disabled={twoFactorLoading} onClick={() => void fetch2FAStatus()} style={{ marginLeft: 12 }}>Retry</button>
                  </div>
                )}

                <input
                  autoFocus
                  aria-label="Authenticator verification code"
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  value={verificationCode}
                  onChange={e => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                  style={{
                    width: '100%', padding: '12px', fontSize: '1.5rem', textAlign: 'center',
                    letterSpacing: '0.4em', fontWeight: 600, fontFamily: 'monospace',
                    borderRadius: 12, border: '2px solid var(--brand-primary)', outline: 'none',
                    marginBottom: 20, boxSizing: 'border-box',
                  }}
                />

                <div style={{ display: 'flex', gap: 12 }}>
                  <button
                    className="ent-secondary-btn"
                    style={{ flex: 1 }}
                    onClick={() => setSetupStep(1)}
                    disabled={twoFactorActionLoading}
                  >
                    ← Back
                  </button>
                  <button
                    className="ent-primary-btn"
                    style={{ flex: 2, background: 'var(--brand-primary)' }}
                    onClick={() => void handleConfirm2FAEnable()}
                    disabled={twoFactorActionLoading || verificationCode.length !== 6}
                  >
                    {twoFactorActionLoading ? 'Verifying...' : 'Activate 2FA'}
                  </button>
                </div>
              </div>
            )}

            {setupStep === 3 && (
              <div>
                <div style={{ textAlign: 'center', marginBottom: 20 }}>
                  <div className="sa-security-icon" style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--sa-success-bg)', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: 24 }}><ShieldCheck size={24} aria-hidden="true" /></div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 6px' }}>
                    2FA Activated! Save Your Recovery Codes
                  </h3>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-primary)', fontWeight: 600, margin: 0 }}>
                    Save these single-use recovery codes now. If you lose your phone, you will need these to sign in.
                  </p>
                </div>

                <div style={{
                  background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 12, padding: 16,
                  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', margin: '16px 0',
                }}>
                  {generatedRecoveryCodes.map((code, idx) => (
                    <div className="sa-recovery-code" key={idx} style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', textAlign: 'center', background: 'var(--bg-card)', padding: '6px', borderRadius: 6, border: '1px solid var(--border)' }}>
                      {code}
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                  <button
                    className="ent-secondary-btn"
                    style={{ flex: 1, fontSize: '0.8rem' }}
                    onClick={() => copyToClipboard(generatedRecoveryCodes.join('\n'), setCopiedCodes)}
                  >
                    {copiedCodes ? 'Copied All' : 'Copy All Codes'}
                  </button>
                  <button
                    className="ent-secondary-btn"
                    style={{ flex: 1, fontSize: '0.8rem' }}
                    onClick={() => downloadCodesAsFile(generatedRecoveryCodes)}
                  >
                    Download .txt
                  </button>
                </div>

                <button
                  className="ent-primary-btn"
                  style={{ width: '100%', background: 'var(--sa-success)', padding: '12px' }}
                  onClick={() => setShowSetupModal(false)}
                >
                  I Have Saved My Recovery Codes →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showDisableModal && (
        <div className="sa-modal-backdrop" style={{
          position: 'fixed', inset: 0, background: 'var(--sa-backdrop)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20,
        }}>
          <div className="sa-dialog" role="dialog" aria-modal="true" aria-label="Account security" style={{
            background: 'var(--bg-card)', borderRadius: 16, padding: 20, maxWidth: 440, width: '100%',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
          }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px' }}>
              Disable Two-Factor Authentication
            </h3>
            <p style={{ fontSize: '0.83rem', color: 'var(--text-primary)', margin: '0 0 16px' }}>
              Disabling 2FA will reduce your account security. Please verify your identity with your account password or current 6-digit code.
            </p>

            {twoFactorError && (
              <div className="sa-error" role="alert" style={{ padding: '10px 14px', background: 'var(--sa-danger-bg)', border: '1px solid var(--sa-danger-border)', borderRadius: 8, color: 'var(--text-primary)', fontSize: '0.83rem', fontWeight: 600, marginBottom: 14 }}>
                {twoFactorError}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Account Password</label>
                <input
                  type="password"
                  value={disablePassword}
                  onChange={e => setDisablePassword(e.target.value)}
                  placeholder="Enter password"
                  style={inputStyle}
                />
              </div>
              <div style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-primary)', fontWeight: 700 }}>OR</div>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Current 6-Digit Authenticator Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={disableTotpCode}
                  onChange={e => setDisableTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  style={{ ...inputStyle, textAlign: 'center', letterSpacing: '0.2em', fontWeight: 700 }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                className="ent-secondary-btn"
                style={{ flex: 1 }}
                onClick={() => setShowDisableModal(false)}
                disabled={twoFactorActionLoading}
              >
                Cancel
              </button>
              <button
                className="sa-danger-button"
                style={{
                  flex: 1.5, padding: '10px', borderRadius: 8, border: 'none',
                  background: 'var(--sa-danger)', color: 'var(--text-primary)', fontWeight: 700, cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
                onClick={() => void handleConfirm2FADisable()}
                disabled={twoFactorActionLoading || (!disablePassword && !disableTotpCode)}
              >
                {twoFactorActionLoading ? 'Disabling...' : 'Confirm Disable'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showRegenModal && (
        <div className="sa-modal-backdrop" style={{
          position: 'fixed', inset: 0, background: 'var(--sa-backdrop)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20,
        }}>
          <div className="sa-dialog" role="dialog" aria-modal="true" aria-label="Account security" style={{
            background: 'var(--bg-card)', borderRadius: 16, padding: 20, maxWidth: 460, width: '100%',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', maxHeight: '90vh', overflowY: 'auto',
          }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px' }}>
              Regenerate 2FA Recovery Codes
            </h3>

            {newRegenCodes.length === 0 ? (
              <div>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-primary)', margin: '0 0 16px' }}>
                  Generating new recovery codes will invalidate all previously generated codes. Please enter your account password to confirm.
                </p>

                {twoFactorError && (
                  <div className="sa-error" role="alert" style={{ padding: '10px 14px', background: 'var(--sa-danger-bg)', border: '1px solid var(--sa-danger-border)', borderRadius: 8, color: 'var(--text-primary)', fontSize: '0.83rem', fontWeight: 600, marginBottom: 14 }}>
                    {twoFactorError}
                  <button type="button" className="ent-secondary-btn" disabled={twoFactorLoading} onClick={() => void fetch2FAStatus()} style={{ marginLeft: 12 }}>Retry</button>
                  </div>
                )}

                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>Account Password</label>
                  <input
                    type="password"
                    value={regenPassword}
                    onChange={e => setRegenPassword(e.target.value)}
                    placeholder="Enter password"
                    style={inputStyle}
                  />
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    className="ent-secondary-btn"
                    style={{ flex: 1 }}
                    onClick={() => setShowRegenModal(false)}
                    disabled={twoFactorActionLoading}
                  >
                    Cancel
                  </button>
                  <button
                    className="ent-primary-btn"
                    style={{ flex: 1.5, background: 'var(--brand-primary)' }}
                    onClick={() => void handleRegenerateCodes()}
                    disabled={twoFactorActionLoading || !regenPassword.trim()}
                  >
                    {twoFactorActionLoading ? 'Generating...' : 'Generate New Codes'}
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p style={{ fontSize: '0.83rem', color: 'var(--text-primary)', fontWeight: 600, margin: '0 0 12px' }}>
                  New recovery codes generated. All previous recovery codes are now invalid.
                </p>

                <div style={{
                  background: 'var(--bg-element)', border: '1px solid var(--border)', borderRadius: 12, padding: 14,
                  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 14px', margin: '14px 0',
                }}>
                  {newRegenCodes.map((code, idx) => (
                    <div className="sa-recovery-code" key={idx} style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)', textAlign: 'center', background: 'var(--bg-card)', padding: '6px', borderRadius: 6, border: '1px solid var(--border)' }}>
                      {code}
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                  <button
                    className="ent-secondary-btn"
                    style={{ flex: 1, fontSize: '0.8rem' }}
                    onClick={() => copyToClipboard(newRegenCodes.join('\n'), setCopiedCodes)}
                  >
                    {copiedCodes ? 'Copied' : 'Copy Codes'}
                  </button>
                  <button
                    className="ent-secondary-btn"
                    style={{ flex: 1, fontSize: '0.8rem' }}
                    onClick={() => downloadCodesAsFile(newRegenCodes)}
                  >
                    Download .txt
                  </button>
                </div>

                <button
                  className="ent-primary-btn"
                  style={{ width: '100%', background: 'var(--sa-success)' }}
                  onClick={() => setShowRegenModal(false)}
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
};
