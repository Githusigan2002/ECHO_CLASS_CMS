import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, LoaderCircle } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { AuthPasswordField } from '../components/auth/AuthPasswordField';
import { authService } from '../services/authService';
import { apiErrorMessage } from '../services/apiClient';

const steps = ['Email', 'Verify code', 'New password'];

export function ForgotPasswordPage() {
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const requestCode = async () => {
    setError(''); setNotice('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    setLoading(true);
    try {
      const response = await authService.requestPasswordReset(email.trim().toLowerCase());
      if (!response.success) throw new Error(response.message || 'The verification code could not be requested.');
      setCode('');
      setResetToken('');
      setNotice(response.message || 'Recovery request received. Check your email or contact your university administrator.');
      setStep(1);
    } catch (caught) { setError(apiErrorMessage(caught)); } finally { setLoading(false); }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (step === 0) { await requestCode(); return; }
    setError(''); setNotice('');
    if (step === 1 && !/^\d{6}$/.test(code)) { setError('Enter the six-digit verification code.'); return; }
    if (step === 2 && password.length < 8) { setError('Use at least eight characters for your password.'); return; }
    if (step === 2 && password !== confirm) { setError('The new passwords do not match.'); return; }
    if (step === 2 && !resetToken) { setError('Request a new verification code to continue.'); setStep(0); return; }
    setLoading(true);
    try {
      if (step === 1) {
        const response = await authService.verifyOTP(email.trim().toLowerCase(), code);
        if (!response.success) throw new Error(response.message || 'The code could not be verified.');
        if (!response.resetToken) throw new Error('Verification could not be completed. Request a new code and try again.');
        setResetToken(response.resetToken); setCode(''); setStep(2);
      } else if (step === 2) {
        const response = await authService.resetPassword(email.trim().toLowerCase(), resetToken, password);
        if (!response.success) throw new Error(response.message || 'Your password could not be updated.');
        setResetToken(''); setPassword(''); setConfirm(''); setStep(3);
      }
    } catch (caught) { setError(apiErrorMessage(caught)); } finally { setLoading(false); }
  };

  const titles = ['Forgot password?', 'Check your email', 'Set a new password'];
  return <AuthLayout>
    {step === 3 ? <div className="access-complete"><CheckCircle2 size={40} aria-hidden="true" /><div><h1>Password updated</h1><p>You can now sign in with your new password.</p></div><Link className="access-primary" to="/login">Back to sign in<ArrowRight size={16} aria-hidden="true" /></Link></div> : <>
      <Link to="/login" className="access-back"><ArrowLeft size={14} aria-hidden="true" />Back to sign in</Link>
      <ol className="access-steps" aria-label="Password reset progress">{steps.map((label, index) => <li key={label} className={index === step ? 'current' : index < step ? 'done' : ''} aria-current={index === step ? 'step' : undefined}><span aria-hidden="true">{index < step ? <Check size={12} /> : index + 1}</span>{label}</li>)}</ol>
      <header className="access-heading"><h1>{titles[step]}</h1><p>{step === 0 ? 'Enter your account email to request a verification code.' : step === 1 ? `Enter the six-digit verification code for ${email.trim()}.` : 'Choose a password with at least eight characters.'}</p></header>
      {error && <div className="access-alert access-error" role="alert">{error}</div>}{notice && <div className="access-alert access-info" role="status">{notice}</div>}
      <form onSubmit={submit} className="access-form"><fieldset disabled={loading}>
        {step === 0 && <label className="access-field" htmlFor="reset-email">Email address<input id="reset-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={event => setEmail(event.target.value)} /></label>}
        {step === 1 && <label className="access-field" htmlFor="reset-code">Verification code<input id="reset-code" className="access-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ''))} /></label>}
        {step === 2 && <><AuthPasswordField id="reset-password" label="New password" autoComplete="new-password" minLength={8} value={password} onChange={setPassword} /><AuthPasswordField id="reset-confirm" label="Confirm new password" autoComplete="new-password" minLength={8} value={confirm} onChange={setConfirm} /></>}
        <button className="access-primary" type="submit" disabled={loading}>{loading ? <><LoaderCircle size={16} className="access-spinner" aria-hidden="true" />{step === 0 ? 'Sending code...' : step === 1 ? 'Verifying...' : 'Updating password...'}</> : <>{step === 0 ? 'Send verification code' : step === 1 ? 'Verify code' : 'Update password'}<ArrowRight size={16} aria-hidden="true" /></>}</button>
        {step === 1 && <div className="access-options"><button className="access-text-button" type="button" onClick={() => void requestCode()}>Resend code</button><button className="access-text-button" type="button" onClick={() => { setStep(0); setCode(''); setResetToken(''); setError(''); setNotice(''); }}>Use a different email</button></div>}
      </fieldset></form>
    </>}
  </AuthLayout>;
}
