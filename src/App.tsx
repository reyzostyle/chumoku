import { AuthProvider, useAuth } from './contexts/AuthContext';
import { TrackerApp } from './components/TrackerApp';
import { LandingPage } from './components/LandingPage';
import { PrivacyPolicy } from './components/PrivacyPolicy';
import { TermsOfService } from './components/TermsOfService';
import { BlogPost, BlogIndex } from './components/BlogPage';
import { postBySlug } from './lib/blog';
import { RefreshOutlineIcon as Loader2 } from '@solar-icons/react';
import { useEffect, useState, lazy, Suspense } from 'react';
import { supabase } from './lib/supabase';
import { ConnectPage, waitingConnect } from './components/ConnectPage';

const PanelPage = lazy(() => import('./components/PanelPage').then(m => ({ default: m.PanelPage })));

function SetNewPasswordForm() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) { setError('Passwords do not match'); return; }
    if (password.length < 6) { setError('Minimum 6 characters'); return; }
    setSaving(true);
    setError('');
    const { error: err } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (err) { setError(err.message); return; }
    setDone(true);
    setTimeout(() => { window.location.href = '/'; }, 2000);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'linear-gradient(160deg, rgb(var(--surface-rgb)) 0%, rgb(var(--surface-rgb)) 100%)' }}>
      <div className="w-full max-w-md rounded-2xl p-8" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' }}>
        {done ? (
          <div className="text-center">
            <div className="text-green-400 text-3xl mb-3">✓</div>
            <p className="text-white font-semibold">Password updated!</p>
            <p className="text-gray-400 text-sm mt-1">Redirecting...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <p className="text-white font-semibold text-lg mb-1">Set new password</p>
              <p className="text-gray-400 text-sm mb-5">Choose a new password for your account.</p>
            </div>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)}
              placeholder="New password" required
              className="w-full px-4 py-2.5 rounded-xl text-white focus:outline-none"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent)'; }}
              onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'; }}
            />
            <input
              type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
              placeholder="Confirm password" required
              className="w-full px-4 py-2.5 rounded-xl text-white focus:outline-none"
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--accent)'; }}
              onBlur={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'; }}
            />
            {error && <p className="text-red-400 text-sm bg-red-400/10 border border-red-400/20 rounded-xl p-3">{error}</p>}
            <button type="submit" disabled={saving} className="w-full py-3 text-white rounded-xl font-semibold disabled:opacity-50" style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}>
              {saving ? 'Saving...' : 'Set new password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function AuthCallbackHandler() {
  const [status, setStatus] = useState<'processing' | 'error' | 'confirmed'>('processing');
  const [isRecovery, setIsRecovery] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const errorParam = params.get('error');

    if (errorParam) {
      setStatus('error');
      setErrorMsg('Authorization was denied.');
      setTimeout(() => window.history.replaceState({}, '', '/'), 2000);
      return;
    }

    if (!code) {
      window.history.replaceState({}, '', '/');
      return;
    }

    // A Supabase Auth callback (login, signup confirmation, or password reset)
    const type = params.get('type');
    supabase.auth.exchangeCodeForSession(code)
      .then(({ error }) => {
        if (error) {
          setStatus('error');
          setErrorMsg(error.message || 'Sign in failed');
          setTimeout(() => window.history.replaceState({}, '', '/'), 3000);
        } else if (type === 'recovery') {
          setIsRecovery(true);
        } else {
          // Email signup confirmation — show a screen instead of auto-redirecting
          // so cross-device users (confirmed on phone, app open on PC) aren't confused
          setStatus('confirmed');
        }
      })
      .catch((err: unknown) => {
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Sign in failed');
        setTimeout(() => window.history.replaceState({}, '', '/'), 3000);
      });
  }, []);

  if (isRecovery) {
    return <SetNewPasswordForm />;
  }

  if (status === 'confirmed') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'linear-gradient(160deg, rgb(var(--surface-rgb)) 0%, rgb(var(--surface-rgb)) 100%)' }}>
        <div className="w-full max-w-sm text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto mb-5">
            <span className="text-emerald-400 text-3xl">✓</span>
          </div>
          <h1 className="text-white font-bold text-xl mb-2">Email confirmed!</h1>
          <p className="text-gray-400 text-sm mb-6 leading-relaxed">
            Your account is ready. Go back to the browser where you signed up and click <span className="text-white font-medium">"Already confirmed? Sign in"</span>.
          </p>
          <button
            onClick={() => { window.history.replaceState({}, '', '/'); window.location.reload(); }}
            className="w-full py-3 text-white rounded-xl font-semibold text-sm"
            style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
          >
            Open Chumoku on this device
          </button>
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen bg-[var(--bg-app)] flex flex-col items-center justify-center gap-3">
        <p className="text-red-400 text-sm">{errorMsg}</p>
        <p className="text-gray-500 text-xs">Redirecting...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-[var(--accent)] animate-spin" />
    </div>
  );
}

function AppContent() {
  const { user, loading } = useAuth();
  const path = window.location.pathname.replace(/\/$/, '') || '/';

  // Public pages, matched before the auth check: they are read by people who
  // are not signed in and by crawlers that never will be.
  if (path === '/privacy') return <PrivacyPolicy />;
  if (path === '/terms') return <TermsOfService />;
  if (path === '/blog') return <BlogIndex />;
  if (path.startsWith('/blog/')) {
    const post = postBySlug(path.replace('/blog/', ''));
    if (post) return <BlogPost post={post} />;
  }
  // The published Chrome extension's side panel. It is the old product and only
  // lives on here so that the extension does not break for whoever has it.
  if (path === '/panel') return <Suspense fallback={null}><PanelPage /></Suspense>;
  // Signed in on the way to letting Claude or Codex in: back to that page.
  if (user && path !== '/connect' && !window.location.search.includes('type=recovery')) {
    const to = waitingConnect();
    if (to) { window.location.replace(to); return null; }
  }
  if (path === '/auth/callback' && !loading) return <AuthCallbackHandler />;

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-app)] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[var(--accent)] animate-spin" />
      </div>
    );
  }
  if (path === '/connect') return <ConnectPage />;
  return user ? <TrackerApp key={user.id} /> : <LandingPage />;
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
