import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { tracker } from '../lib/tracker';
import { appOf } from '../../supabase/functions/_shared/mcp-auth.ts';
import { AuthModal } from './AuthModal';
import { Check, Claude, Codex } from './BrandIcons';
import { Button } from './Page';

// Where Claude, Codex and the rest send a person to let them in (mcp/auth.ts is
// the other half). Saying yes sends a one-time code back to the app that asked.

// Signing in with Google leaves the page, so what was asked waits in this tab.
const KEY = 'chumoku_connect', GOOD_MS = 15 * 60_000;
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify([Date.now(), window.location.search])); } catch { /* private mode */ } };
export function waitingConnect(): string | null {
  try {
    const [at, search] = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') ?? [0, ''];
    sessionStorage.removeItem(KEY);
    return Date.now() - at < GOOD_MS ? `/connect${search}` : null;
  } catch { return null; }
}

export function ConnectPage() {
  const { user, signOut } = useAuth();
  const [auth, setAuth] = useState<null | 'login' | 'signup'>(null);
  const [state, setState] = useState<'' | 'busy' | 'done'>('');
  const [error, setError] = useState('');
  const p = new URLSearchParams(window.location.search);
  const client = p.get('client_id') ?? '', redirect = p.get('redirect_uri') ?? '', challenge = p.get('code_challenge') ?? '';
  const app = p.get('response_type') === 'code' && p.get('code_challenge_method') === 'S256' ? appOf(client, redirect) : null;

  const back = (answer: Record<string, string>) => {
    const to = new URL(redirect), given = p.get('state');
    for (const [k, v] of Object.entries(answer)) to.searchParams.set(k, v);
    if (given) to.searchParams.set('state', given);
    setState('done');
    window.location.href = to.href;
  };
  const allow = async () => {
    setState('busy'); setError('');
    try { back({ code: (await tracker<{ code: string }>('mcp.allow', { client, redirect, challenge })).code }); } catch (e) { setError((e as Error).message); setState(''); }
  };
  const open = (mode: 'login' | 'signup') => { keep(); setAuth(mode); };

  const Mark = app?.startsWith('Claude') ? Claude : app === 'Codex' || app === 'ChatGPT' ? Codex : null;
  return (
    <div className="connect">
      <main className="glow connect-card">
        <p className="flex items-center gap-3 mb-7" aria-hidden="true">
          {Mark && <><span className="connect-tile"><Mark className="w-6 h-6" /></span><i className="connect-dots" /></>}
          <span className="connect-tile"><img src="/chumoku-mark.png" alt="" className="w-6 h-auto" /></span>
        </p>
        {!app ? (<>
          <h1>This link is not complete</h1>
          <p className="connect-say">Start again from the app you want to connect.</p>
          <a className="btn btn--secondary mt-7" href="/">Open Chumoku</a>
        </>) : state === 'done' ? (<>
          <h1>Back to {app}</h1>
          <p className="connect-say">You can close this page.</p>
        </>) : (<>
          <h1>Connect {app}</h1>
          <ul className="connect-can">
            {['See your tables and posts', 'Add and remove accounts', 'Watch videos on your plan'].map(x => <li key={x}><Check className="w-4 h-4" />{x}</li>)}
          </ul>
          {error && <p className="text-[14px] mb-4" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
          {user ? (<>
            <div className="flex gap-2">
              <Button variant="primary" onClick={allow} disabled={!!state}>{state ? 'Connecting' : 'Allow'}</Button>
              <Button variant="secondary" onClick={() => back({ error: 'access_denied' })} disabled={!!state}>Cancel</Button>
            </div>
            <p className="text-[13px] mt-5" style={{ color: 'var(--text-muted)' }}>{user.email} <button type="button" className="underline underline-offset-2 ml-1.5" onClick={() => { signOut(); open('login'); }}>Not you?</button></p>
          </>) : (
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => open('login')}>Sign in</Button>
              <Button variant="secondary" onClick={() => open('signup')}>Create account</Button>
            </div>
          )}
        </>)}
      </main>
      {auth && !user && <AuthModal initialMode={auth} onClose={() => setAuth(null)} />}
    </div>
  );
}
