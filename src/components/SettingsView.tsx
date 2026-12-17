import { useEffect, useState } from 'react';
import { ArrowRightUpOutlineIcon as Out } from '@solar-icons/react';
import { useAuth } from '../contexts/AuthContext';
import { DISCORD_URL, SUPPORT_EMAIL } from '../lib/brand';
import { FUNCTIONS_URL, getSessionToken, supabase } from '../lib/supabase';
import { PLANS, type TrackerState } from '../lib/tracker';
import { Confirm } from './AccountSheet';
import { Check } from './BrandIcons';
import { McpConnect } from './McpConnect';
import { Button, Page, PageHead } from './Page';
import { bill, type Sub } from './UpgradeView';

const RED = { color: 'rgb(var(--danger-rgb))' }, MUTED = { color: 'var(--text-muted)' };

export function SettingsView({ data, onDisconnect }: { data: TrackerState; onDisconnect: () => Promise<void> }) {
  return (
    <Page>
      <PageHead title="Settings" />
      <Mcp apps={data.apps} onDisconnect={onDisconnect} />
      <div className="set-list">
        <Plan data={data} />
        <SignIn />
        <Row label="Support">
          <span className="flex flex-wrap gap-x-6 gap-y-2">
            <a className="set-link" href={DISCORD_URL} target="_blank" rel="noopener noreferrer">Discord<Out className="w-3.5 h-3.5" /></a>
            <a className="set-link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
          </span>
        </Row>
        <DeleteAccount />
      </div>
      <p className="text-[13px] mt-6 flex gap-5" style={MUTED}>
        <a className="hover:text-[var(--text)]" href="/privacy">Privacy</a>
        <a className="hover:text-[var(--text)]" href="/terms">Terms</a>
      </p>
    </Page>
  );
}

// One setting: its name, what it is now, what can be done about it, and
// whatever opens under it.
function Row({ label, children, action, more, error }: { label: string; children: React.ReactNode; action?: React.ReactNode; more?: React.ReactNode; error?: string }) {
  return (
    <section className="set">
      <h2>{label}</h2>
      <div className="min-w-0">
        <div className="set-line"><div className="set-now">{children}</div>{action && <div className="flex items-center gap-4 flex-shrink-0">{action}</div>}</div>
        {more && <div className="mt-4">{more}</div>}
        {error && <p className="text-[13px] mt-3" style={RED}>{error}</p>}
      </div>
    </section>
  );
}

const date = (at: string) => new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

function Plan({ data }: { data: TrackerState }) {
  const { plan } = data, paid = plan.name !== 'free' && plan.billing && !plan.beta;
  const [sub, setSub] = useState<Sub>({});
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (paid) bill<Sub>('status').then(setSub).catch(() => {}); }, [paid]);
  const change = async (action: 'cancel' | 'resume') => {
    setBusy(true); setError(''); setSure(false);
    try { setSub(await bill<Sub>(action)); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const { accounts, messages, videos, label } = PLANS[plan.name], used = new Set(data.boards.flatMap(b => b.accounts)).size;
  // What is sold as unlimited is counted, not measured against a number.
  const of = (n: number, most: number, what: string) => `${plan.name === 'unlimited' || n > most ? n : `${n} of ${most}`} ${what}`;
  return (
    <Row
      label="Plan" error={error}
      action={<>
        {sub.until && !sub.ending && !sure && <Button size="sm" variant="text" onClick={() => setSure(true)} disabled={busy}>Cancel</Button>}
        {sub.ending ? <Button size="sm" variant="secondary" onClick={() => change('resume')} disabled={busy}>Keep {label}</Button>
          : <Button size="sm" variant="secondary" onClick={() => { window.location.hash = '#/upgrade'; }}>{plan.name === 'unlimited' ? 'Change' : 'Upgrade'}</Button>}
      </>}
      more={sure && <Confirm text={`${label} stays on until ${date(sub.until!)}.`} yes={`Cancel ${label}`} no="Keep it" onYes={() => change('cancel')} onNo={() => setSure(false)} />}
    >
      <p>{label}{plan.beta && <span style={MUTED}>, free in the beta</span>}{sub.until && <span style={MUTED}>, {sub.ending ? 'ends' : 'renews'} {date(sub.until)}</span>}</p>
      <p className="set-note">{[of(used, accounts, 'accounts'), messages && of(plan.messages, messages, 'messages'), videos && `${Math.min(plan.videos, videos)} of ${videos} videos`].filter(Boolean).join(', ')}</p>
    </Row>
  );
}

// The one thing here worth looking at, so it is a card and not a row.
function Mcp({ apps, onDisconnect }: { apps: string[]; onDisconnect: () => Promise<void> }) {
  const [error, setError] = useState('');
  const off = async () => { setError(''); try { await onDisconnect(); } catch (e) { setError((e as Error).message); } };
  return (
    <section className="glow set-mcp">
      <div>
        <h2 className="text-[22px] leading-[28px] font-medium tracking-tight">Use it in Claude or Codex</h2>
        {apps.length > 0 && <p className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-[14px]"><span className="flex items-center gap-2"><Check className="w-4 h-4" style={{ color: 'var(--process)' }} />{apps.join(', ')} connected</span><Button size="sm" variant="text" onClick={off}>Disconnect</Button></p>}
        {error && <p className="text-[13px] mt-3" style={RED}>{error}</p>}
      </div>
      <McpConnect />
    </section>
  );
}

function SignIn() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [state, setState] = useState<'' | 'busy' | 'done'>('');
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError('Use at least 8 characters.'); return; }
    setState('busy'); setError('');
    const { error: no } = await supabase.auth.updateUser({ password });
    if (no) {
      setState('');
      setError(no.code === 'same_password' ? 'That is the password you have now.' : no.code === 'reauthentication_needed' ? 'Sign out, sign in again and then change it.' : no.code === 'weak_password' ? 'That password is too easy to guess.' : 'The password was not changed. Try again.');
      return;
    }
    setState('done'); setPassword(''); setOpen(false);
  };
  return (
    <Row
      label="Account" error={error}
      action={<>
        <Button size="sm" variant="text" onClick={() => { setOpen(o => !o); setState(''); setError(''); }}>{state === 'done' ? <><Check className="w-3.5 h-3.5" />Password changed</> : 'Change password'}</Button>
        <Button size="sm" variant="secondary" onClick={() => signOut()}>Sign out</Button>
      </>}
      more={open && (
        <form onSubmit={save} className="flex gap-2">
          <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
          <input type="password" autoComplete="new-password" autoFocus value={password} onChange={e => setPassword(e.target.value)} placeholder="New password" aria-label="New password" className="field flex-1 min-w-0" />
          <Button type="submit" variant="primary" disabled={!password || state === 'busy'}>{state === 'busy' ? 'Saving' : 'Save'}</Button>
        </form>
      )}
    ><p className="truncate">{user?.email}</p></Row>
  );
}

function DeleteAccount() {
  const { signOut } = useAuth();
  const [step, setStep] = useState<'idle' | 'sure' | 'busy'>('idle');
  const [error, setError] = useState('');
  const go = async () => {
    setStep('busy');
    try {
      const res = await fetch(`${FUNCTIONS_URL}/delete-account`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await getSessionToken()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
      });
      if (!res.ok) throw new Error();
      await signOut().catch(() => {});
    } catch { setError(`Could not delete it. Write to ${SUPPORT_EMAIL}.`); setStep('idle'); }
  };
  return (
    <Row
      label="Delete account" error={error}
      action={step === 'idle' && <Button size="sm" variant="text" onClick={() => setStep('sure')}>Delete</Button>}
    >
      {step === 'sure' ? <Confirm text="Your tables and chat go with it, for good." yes="Delete account" onYes={go} onNo={() => setStep('idle')} />
        : <p style={MUTED}>{step === 'busy' ? 'Deleting' : 'Your tables and chat go with it'}</p>}
    </Row>
  );
}
