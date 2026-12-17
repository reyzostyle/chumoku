import { useEffect, useState } from 'react';
import { ArrowRightUpOutlineIcon as Out, CopyOutlineIcon as Copy } from '@solar-icons/react';
import { useAuth } from '../contexts/AuthContext';
import { DISCORD_URL, SUPPORT_EMAIL } from '../lib/brand';
import { FUNCTIONS_URL, getSessionToken, supabase } from '../lib/supabase';
import { PLANS, tracker, type PlanName, type TrackerState } from '../lib/tracker';
import { Confirm } from './AccountSheet';
import { Check, Claude, Codex, Discord } from './BrandIcons';
import { Button, Page, PageHead, Panel, Seg } from './Page';
import { Plans } from './Plans';

const RED = { color: 'rgb(var(--danger-rgb))' }, MUTED = { color: 'var(--text-muted)' }, INK = { color: 'var(--text)' };

export function SettingsView({ data, onConnected }: { data: TrackerState; onConnected: (at: string | null) => void }) {
  return (
    <Page>
      <PageHead title="Settings" />
      <div className="space-y-3">
        <PlanPanel data={data} />
        <Assistants connectedAt={data.connectedAt} onConnected={onConnected} />
        <Panel>
          <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3">
            <Discord className="w-5 h-5 flex-shrink-0" />
            <span className="text-[15px] font-medium flex-1" style={INK}>Support</span>
            <Out className="w-4 h-4" style={MUTED} />
          </a>
        </Panel>
        <SignIn />
        <DeleteAccount />
      </div>
      <p className="text-[13px] mt-8 flex flex-wrap gap-x-5 gap-y-2" style={MUTED}>
        <a className="hover:text-[var(--text)]" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        <a className="hover:text-[var(--text)]" href="/privacy">Privacy</a>
        <a className="hover:text-[var(--text)]" href="/terms">Terms</a>
      </p>
    </Page>
  );
}

const date = (at: string) => new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

type Sub = { until?: string; ending?: boolean };
function PlanPanel({ data }: { data: TrackerState }) {
  const { plan } = data;
  const [sub, setSub] = useState<Sub>({});
  const [busy, setBusy] = useState<PlanName | 'sub' | null>(null);
  const [sure, setSure] = useState<'cancel' | PlanName | null>(null);
  const [error, setError] = useState('');
  const bill = <T,>(action: string, to?: PlanName) => tracker<T>(action, { plan: to }, 'That did not work. Try again.', 'billing');
  const paid = plan.name !== 'free';
  useEffect(() => { if (paid && plan.billing) tracker<Sub>('status', {}, '', 'billing').then(setSub).catch(() => {}); }, [paid, plan.billing]);
  const run = async (what: PlanName | 'sub', work: () => Promise<void>) => {
    setBusy(what); setError(''); setSure(null);
    try { await work(); } catch (e) { setError((e as Error).message); setBusy(null); }
  };
  const change = (action: 'cancel' | 'resume') => run('sub', async () => { setSub(await bill<Sub>(action)); setBusy(null); });
  const pick = (to: PlanName) => run(to, async () => {
    if (!paid || !plan.billing) { window.location.href = (await bill<{ url: string }>('checkout', to)).url; return; }
    await bill('switch', to);
    window.location.reload();
  });

  const { accounts, messages, videos, label } = PLANS[plan.name], used = new Set(data.boards.flatMap(b => b.accounts)).size;
  // What is sold as unlimited is counted, not measured against a number.
  const of = (n: number, most: number, what: string) => `${plan.name === 'unlimited' ? n : `${Math.min(n, most)} of ${most}`} ${what}`;
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[15px] font-medium flex-1" style={INK}>{label}</p>
        {sub.until && !sub.ending && !sure && plan.name === 'unlimited' && <Button size="sm" variant="text" onClick={() => setSure('pro')} disabled={!!busy}>Switch to Pro</Button>}
        {sub.until && (sub.ending ? <Button size="sm" variant="secondary" onClick={() => change('resume')} disabled={!!busy}>Keep {label}</Button> : !sure && <Button size="sm" variant="text" onClick={() => setSure('cancel')} disabled={!!busy}>Cancel</Button>)}
      </div>
      <p className="text-[13px] mt-2" style={MUTED}>
        {[used > accounts ? `${used} accounts` : of(used, accounts, 'accounts'), messages && of(plan.messages, messages, 'messages'), videos && `${Math.min(plan.videos, videos)} of ${videos} videos this month`].filter(Boolean).join(', ')}
        {!plan.billing && '. Free while it is new'}
        {sub.until && `. ${sub.ending ? 'Ends' : 'Renews'} ${date(sub.until)}`}
      </p>
      {sure === 'cancel' && <div className="mt-4"><Confirm text={`${label} stays on until ${date(sub.until!)}.`} yes={`Cancel ${label}`} no="Keep it" onYes={() => change('cancel')} onNo={() => setSure(null)} /></div>}
      {sure && sure !== 'cancel' && (
        <div className="mt-4"><Confirm
          text={sure === 'unlimited' ? `$${PLANS.unlimited.price} a month from now, less what is left of ${label}.` : `$${PLANS[sure].price} a month. What is left of ${label} comes off the next bills.`}
          yes={`Switch to ${PLANS[sure].label}`} onYes={() => pick(sure)} onNo={() => setSure(null)}
        /></div>
      )}
      {(!paid || !plan.billing || (plan.name === 'pro' && sub.until && !sure)) && (
        <div className="mt-5"><Plans current={plan.billing ? undefined : plan.name} off={plan.billing ? [] : ['unlimited']} names={paid && plan.billing ? ['unlimited'] : ['pro', 'unlimited']} busy={busy === 'sub' ? null : busy} action={n => (paid && plan.billing ? `Switch to ${PLANS[n].label}` : `Get ${PLANS[n].label}`)} onPick={n => (paid && plan.billing ? setSure(n) : pick(n))} /></div>
      )}
      {error && <p className="text-[13px] mt-3" style={RED}>{error}</p>}
    </Panel>
  );
}

// One link for both. It is shown once, when it is made: the server keeps only
// its hash.
function Assistants({ connectedAt, onConnected }: { connectedAt: string | null; onConnected: (at: string | null) => void }) {
  const [link, setLink] = useState('');
  const [app, setApp] = useState<'claude' | 'codex'>('claude');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const make = async () => {
    setBusy(true); setError('');
    try {
      const { key } = await tracker<{ key: string }>('key.new');
      setLink(`${window.location.origin}/mcp/${key}`);
      setCopied(false);
      onConnected(new Date().toISOString());
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const off = async () => {
    setError('');
    try { await tracker('key.delete'); setLink(''); onConnected(null); } catch (e) { setError((e as Error).message); }
  };
  const paste = app === 'claude' ? link : `codex mcp add chumoku --url ${link}`;
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 flex-shrink-0"><Claude className="w-5 h-5" /><Codex className="w-5 h-5" /></span>
        <p className="text-[15px] font-medium flex-1 whitespace-nowrap" style={INK}>MCP</p>
        {connectedAt && <Button size="sm" variant="text" onClick={off}>Turn off</Button>}
        <Button size="sm" variant={connectedAt ? 'ghost' : 'secondary'} onClick={make} disabled={busy}>{connectedAt ? 'New link' : 'Get link'}</Button>
      </div>
      {link ? (
        <div className="mt-5">
          <Seg options={[{ id: 'claude', label: 'Claude' }, { id: 'codex', label: 'Codex' }]} value={app} onChange={a => { setApp(a); setCopied(false); }} />
          <div className="flex gap-2 mt-4">
            <input readOnly value={paste} aria-label="What to paste" className="field flex-1 min-w-0" onFocus={e => e.currentTarget.select()} />
            <Button variant="primary" onClick={async () => { try { await navigator.clipboard.writeText(paste); setCopied(true); } catch { setError('Select it and copy it.'); } }}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <p className="text-[13px] mt-3" style={MUTED}>
            {app === 'claude' ? 'In Claude: Settings, Connectors, Add custom connector.' : 'Run it in a terminal, or in the Codex app add the link under Settings, MCP servers, as Streamable HTTP.'} Shown only now, so keep it private.
          </p>
        </div>
      ) : (
        <p className="text-[13px] mt-2" style={MUTED}>
          {connectedAt ? `Link made ${date(connectedAt)}. A new one replaces it.` : 'Lets Claude, Codex and other AI apps see your accounts, posts and videos'}
        </p>
      )}
      {error && <p className="text-[13px] mt-3" style={RED}>{error}</p>}
    </Panel>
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
    <Panel>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-[15px] w-full sm:w-auto sm:flex-1 min-w-0 truncate" style={INK}>{user?.email}</p>
        <Button size="sm" variant="ghost" onClick={() => { setOpen(o => !o); setState(''); setError(''); }}>{state === 'done' ? <><Check className="w-3.5 h-3.5" />Password changed</> : 'Change password'}</Button>
        <Button size="sm" variant="ghost" onClick={() => signOut()}>Sign out</Button>
      </div>
      {open && (
        <form onSubmit={save} className="flex gap-2 mt-4">
          <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
          <input type="password" autoComplete="new-password" autoFocus value={password} onChange={e => setPassword(e.target.value)} placeholder="New password" aria-label="New password" className="field flex-1 min-w-0" />
          <Button type="submit" variant="primary" disabled={!password || state === 'busy'}>{state === 'busy' ? 'Saving' : 'Save'}</Button>
        </form>
      )}
      {error && <p className="text-[13px] mt-3" style={RED}>{error}</p>}
    </Panel>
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
    <Panel>
      {step === 'idle' ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-[15px] flex-1" style={{ color: 'var(--text)' }}>Delete account</p>
          <Button size="sm" variant="ghost" onClick={() => setStep('sure')}>Delete</Button>
        </div>
      ) : step === 'sure' ? <Confirm text="Your tables and chat go with it, for good." yes="Delete account" onYes={go} onNo={() => setStep('idle')} />
        : <p className="text-[14px]" style={{ color: 'var(--text-muted)' }}>Deleting</p>}
      {error && <p className="text-[13px] mt-3" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
    </Panel>
  );
}
