import { useState } from 'react';
import { CloseCircleOutlineIcon as X, RefreshOutlineIcon as Loader2 } from '@solar-icons/react';
import { SELLING } from '../lib/brand';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { forgetLastEmail, readLastEmail } from '../lib/user';

const plate: React.CSSProperties = { background: 'var(--bg-raised)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)' };

function GoogleMark() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function AuthModal({ initialMode, onClose, context }: {
  initialMode: 'login' | 'signup';
  onClose: () => void;
  // Said instead of the default when the person was in the middle of something.
  context?: { title?: string; sub?: string };
}) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  // Signing back in as yourself is the common case, so the form starts knowing
  // who you were. Signing up is not: a second account on the same browser
  // begins empty, or the field would be arguing with the person filling it in.
  const [remembered, setRemembered] = useState(() => readLastEmail());
  const [email, setEmail] = useState(() => (initialMode === 'login' ? readLastEmail() : ''));
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password);
        setEmailSent(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
    });
    setLoading(false);
    if (err) setError(err.message);
    else setResetSent(true);
  };

  const handleGoogle = async () => {
    setError('');
    setGoogleLoading(true);
    try { await signInWithGoogle(); }
    catch (err) { setError(err instanceof Error ? err.message : 'An error occurred'); setGoogleLoading(false); }
  };

  // One field style for every input in the modal, on the same plate the rest of
  // the page uses. Focus moves the hairline to --line-strong rather than
  // painting a white border, which at this accent would be a glowing box.
  const fieldProps = {
    className: 'w-full px-4 py-2.5 rounded-[var(--r-sm)] text-sm',
    style: { background: 'var(--bg-app)', border: '1px solid var(--line)', outline: 'none', color: 'var(--text)' },
    onFocus: (e: React.FocusEvent<HTMLInputElement>) => { e.currentTarget.style.borderColor = 'var(--line-strong)'; },
    onBlur: (e: React.FocusEvent<HTMLInputElement>) => { e.currentTarget.style.borderColor = 'var(--line)'; },
  };

  const primaryBtn = 'w-full py-2.5 rounded-[var(--r-sm)] font-semibold text-sm disabled:opacity-50';
  const primaryStyle = { background: 'var(--accent)', color: 'var(--on-accent)' };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center px-4 animate-fade-in"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md p-8 animate-scale-in"
        style={{ background: 'var(--bg-raised)', border: '1px solid var(--line-strong)', borderRadius: 'var(--r-lg)' }}
        onClick={e => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-[var(--r-sm)] transition-colors hover:text-[var(--text)]" style={{ color: 'var(--text-faint)' }}>
          <X className="w-4 h-4" />
        </button>

        <div className="mb-6">
          <p className="text-[19px] font-semibold tracking-tight mb-1" style={{ color: 'var(--text)' }}>
            {emailSent ? 'Almost there' : mode === 'forgot' ? 'Reset password' : mode === 'login' ? 'Welcome back' : (context?.title ?? 'Create your account')}
          </p>
          <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
            {emailSent ? 'Confirm your email to activate your account.' : mode === 'forgot' ? "We'll send you a reset link." : mode === 'login' ? 'Sign in to your Chumoku account.' : (context?.sub ?? (SELLING ? 'Free for 3 accounts.' : 'Free while it is new.'))}
          </p>
        </div>

        {emailSent ? (
          <div className="text-center py-2 animate-fade-in">
            <p className="text-[15px] font-medium mb-2" style={{ color: 'var(--text)' }}>Check your email</p>
            <p className="text-[13px] mb-1" style={{ color: 'var(--text-muted)' }}>We sent a confirmation link to</p>
            <p className="text-[13px] font-medium mb-5" style={{ color: 'var(--text)' }}>{email}</p>
            <div className="p-3 mb-5 text-left" style={plate}>
              <p className="label-mono mb-1.5">One thing</p>
              <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Open the link on <strong style={{ color: 'var(--text)' }}>this device</strong>. Clicking it on your phone while Chumoku is open on a PC will not sign you in here.
              </p>
            </div>
            <button
              onClick={() => { setEmailSent(false); setMode('login'); setPassword(''); }}
              className={`${primaryBtn} mb-3`}
              style={primaryStyle}
            >
              I confirmed my email, sign in
            </button>
            <button onClick={handleGoogle} disabled={googleLoading}
              className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-[var(--r-sm)] font-medium text-sm transition-colors disabled:opacity-50"
              style={{ background: 'var(--bg-app)', border: '1px solid var(--line)', color: 'var(--text)' }}
            >
              {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--text-faint)' }} /> : <GoogleMark />}
              Or continue with Google
            </button>
            <p className="text-[12px] mt-3" style={{ color: 'var(--text-faint)' }}>
              No email? Check spam or{' '}
              <button onClick={() => { setEmailSent(false); setMode('signup'); }} className="underline" style={{ color: 'var(--text-muted)' }}>try again</button>.
            </p>
          </div>
        ) : mode === 'forgot' ? (
          resetSent ? (
            <div className="text-center py-4 animate-fade-in">
              <p className="text-[15px] font-medium mb-1" style={{ color: 'var(--text)' }}>Check your email</p>
              <p className="text-[13px] mb-5" style={{ color: 'var(--text-muted)' }}>Reset link sent to {email}</p>
              <button onClick={() => { setMode('login'); setResetSent(false); }} className="text-[13px]" style={{ color: 'var(--text)' }}>Back to sign in</button>
            </div>
          ) : (
            <form onSubmit={handleForgot} className="space-y-4">
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" required {...fieldProps} />
              {error && <p className="text-[13px] rounded-[var(--r-sm)] p-3" style={{ color: 'rgb(var(--danger-rgb))', background: 'rgba(var(--danger-rgb),0.08)', border: '1px solid rgba(var(--danger-rgb),0.2)' }}>{error}</p>}
              <button type="submit" disabled={loading} className={primaryBtn} style={primaryStyle}>
                {loading ? 'Sending...' : 'Send reset link'}
              </button>
              <div className="text-center">
                <button type="button" onClick={() => setMode('login')} className="text-[13px] transition-colors hover:text-[var(--text)]" style={{ color: 'var(--text-muted)' }}>Back to sign in</button>
              </div>
            </form>
          )
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-3 mb-4">
              {/* Recognised, not assumed. Nothing is signed in until a password
                  or Google says so; this only saves typing an address you have
                  typed before, and the way out sits next to it rather than
                  three screens away. */}
              {mode === 'login' && remembered && email === remembered && (
                <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--text-faint)' }}>
                  <span className="truncate">Last signed in as {remembered}</span>
                  <button
                    type="button"
                    onClick={() => { forgetLastEmail(); setRemembered(''); setEmail(''); setPassword(''); }}
                    className="flex-shrink-0 underline transition-colors hover:text-[var(--text)]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Use another account
                  </button>
                </div>
              )}
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" required {...fieldProps} />
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" required {...fieldProps} />
              {mode === 'login' && (
                <div className="text-right">
                  <button type="button" onClick={() => { setMode('forgot'); setError(''); }} className="text-[12px] transition-colors hover:text-[var(--text-muted)]" style={{ color: 'var(--text-faint)' }}>
                    Forgot password?
                  </button>
                </div>
              )}
              {error && <p className="text-[13px] rounded-[var(--r-sm)] p-3" style={{ color: 'rgb(var(--danger-rgb))', background: 'rgba(var(--danger-rgb),0.08)', border: '1px solid rgba(var(--danger-rgb),0.2)' }}>{error}</p>}
              <button type="submit" disabled={loading || googleLoading} className={primaryBtn} style={primaryStyle}>
                {loading ? 'Loading...' : mode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
              <span className="label-mono">or</span>
              <div className="flex-1 h-px" style={{ background: 'var(--line)' }} />
            </div>

            <button onClick={handleGoogle} disabled={googleLoading || loading}
              className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-[var(--r-sm)] font-medium text-sm disabled:opacity-50"
              style={{ background: 'var(--bg-app)', border: '1px solid var(--line)', color: 'var(--text)' }}
            >
              {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--text-faint)' }} /> : <GoogleMark />}
              {googleLoading ? 'Redirecting...' : 'Continue with Google'}
            </button>

            <div className="mt-5 text-center">
              <button onClick={() => {
                const next = mode === 'login' ? 'signup' : 'login';
                setMode(next);
                setError('');
                // A remembered address belongs on the sign-in form, not on the
                // one making a new account.
                setEmail(next === 'login' ? remembered : '');
              }}
                className="text-[13px] transition-colors hover:text-[var(--text)]" style={{ color: 'var(--text-muted)' }}>
                {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
