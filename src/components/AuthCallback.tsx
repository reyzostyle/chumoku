import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Button } from './Page';

// Where the links in our emails land: an address confirmed, or a new password.
const open = () => { window.location.href = '/'; };

export function AuthCallback() {
  const [at, setAt] = useState<'' | 'password' | 'saved' | 'confirmed' | 'expired'>('');
  useEffect(() => {
    const p = new URLSearchParams(window.location.search), code = p.get('code');
    if (!code) { if (p.get('error')) setAt('expired'); else open(); return; }
    supabase.auth.exchangeCodeForSession(code)
      .then(({ error }) => setAt(error ? 'expired' : p.get('type') === 'recovery' ? 'password' : 'confirmed'))
      .catch(() => setAt('expired'));
  }, []);
  if (!at) return null;
  return (
    <div className="connect">
      <main className="card connect-card">
        {at === 'password' ? <NewPassword onDone={() => setAt('saved')} /> : (<>
          <h1>{at === 'confirmed' ? 'Email confirmed' : at === 'saved' ? 'Password changed' : 'This link has expired'}</h1>
          {at === 'confirmed' && <p className="connect-say">Signed up on another device? Go back there and sign in.</p>}
          {at === 'expired' && <p className="connect-say">Sign in again to get a new one.</p>}
          <Button variant="primary" className="w-full mt-7" onClick={open}>Open Chumoku</Button>
        </>)}
      </main>
    </div>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    setBusy(true); setError('');
    const { error: no } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (no) setError(no.code === 'same_password' ? 'That is the password you have now.' : no.code === 'weak_password' ? 'That password is too easy to guess.' : 'The password was not changed. Try again.');
    else onDone();
  };
  return (
    <form onSubmit={save} className="grid gap-3">
      <h1 className="mb-3">New password</h1>
      <input type="password" autoComplete="new-password" autoFocus value={password} onChange={e => setPassword(e.target.value)} placeholder="New password" aria-label="New password" className="field w-full" />
      {error && <p className="text-[14px]" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
      <Button type="submit" variant="primary" disabled={!password || busy}>{busy ? 'Saving' : 'Save'}</Button>
    </form>
  );
}
