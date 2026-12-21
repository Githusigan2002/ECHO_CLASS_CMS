import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { AuthPasswordField } from '../components/auth/AuthPasswordField';
import { authService, roleHome } from '../services/authService';
import { apiErrorMessage } from '../services/apiClient';

export function LoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!tempToken && (!identifier.trim() || !password)) { setError('Enter your email or username and password.'); return; }
    if (tempToken && (!code.trim() || (!recovery && !/^\d{6}$/.test(code)))) { setError(recovery ? 'Enter your recovery code.' : 'Enter the six-digit authenticator code.'); return; }
    setLoading(true);
    try {
      const response = tempToken
        ? await authService.login2FA(tempToken, code, rememberMe)
        : await authService.login(identifier, password, rememberMe);
      if (response.require2FA && response.tempToken) { setTempToken(response.tempToken); setCode(''); setRecovery(false); }
      else if (response.success && response.user) navigate(roleHome[response.user.role], { replace: true });
      else setError(response.message || 'Sign-in could not be completed. Please try again.');
    } catch (caught) { setError(apiErrorMessage(caught)); } finally { setLoading(false); }
  };

  return <AuthLayout>
    <header className="access-heading"><h1>{tempToken ? 'Verify your sign-in' : 'Sign in'}</h1><p>{tempToken ? recovery ? 'Enter a single-use recovery code.' : 'Enter the six-digit code from your authenticator app.' : 'Access your ECHO CLASS workspace.'}</p></header>
    {error && <div className="access-alert access-error" role="alert">{error}</div>}
    <form onSubmit={submit} className="access-form"><fieldset disabled={loading}>
      {tempToken ? <>
        <label className="access-field" htmlFor="signin-code">{recovery ? 'Recovery code' : 'Verification code'}<input id="signin-code" className="access-code" autoFocus required autoComplete="one-time-code" inputMode={recovery ? 'text' : 'numeric'} pattern={recovery ? undefined : '[0-9]{6}'} maxLength={recovery ? 12 : 6} value={code} onChange={event => setCode(recovery ? event.target.value : event.target.value.replace(/\D/g, ''))} /></label>
        <button className="access-text-button" type="button" onClick={() => { setRecovery(value => !value); setCode(''); setError(''); }}>{recovery ? 'Use an authenticator code' : 'Use a recovery code instead'}</button>
      </> : <>
        <label className="access-field" htmlFor="signin-identifier">Email or username<input id="signin-identifier" required autoComplete="username" autoCapitalize="none" spellCheck={false} value={identifier} onChange={event => setIdentifier(event.target.value)} /></label>
        <AuthPasswordField id="signin-password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} />
        <div className="access-options"><label className="access-check"><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} />Remember me</label><Link to="/forgot-password">Forgot password?</Link></div>
      </>}
      <button type="submit" className="access-primary" disabled={loading}>{loading && <LoaderCircle size={16} className="access-spinner" aria-hidden="true" />}{loading ? tempToken ? 'Verifying...' : 'Signing in...' : tempToken ? 'Verify and continue' : 'Sign in'}{!loading && <ArrowRight size={16} aria-hidden="true" />}</button>
      {tempToken && <button type="button" className="access-secondary" onClick={() => { setTempToken(''); setCode(''); setRecovery(false); setError(''); }}><ArrowLeft size={16} aria-hidden="true" />Back to sign in</button>}
    </fieldset></form>
  </AuthLayout>;
}
