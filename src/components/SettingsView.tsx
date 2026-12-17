import { useState } from 'react';
import { CopyOutlineIcon as Copy } from '@solar-icons/react';
import { useAuth } from '../contexts/AuthContext';
import { SUPPORT_EMAIL } from '../lib/brand';
import { FUNCTIONS_URL, getSessionToken } from '../lib/supabase';
import { tracker } from '../lib/tracker';
import { Confirm } from './AccountSheet';
import { Check, Claude } from './BrandIcons';
import { Button, Page, PageHead, Panel } from './Page';

export function SettingsView({ connectedAt, onConnected }: { connectedAt: string | null; onConnected: (at: string | null) => void }) {
  const { user, signOut } = useAuth();
  return (
    <Page>
      <PageHead title="Settings" />
      <div className="space-y-3">
        <ClaudeLink connectedAt={connectedAt} onConnected={onConnected} />
        <Panel>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[15px] flex-1 min-w-0 truncate" style={{ color: 'var(--text)' }}>{user?.email}</p>
            <Button size="sm" variant="ghost" onClick={() => signOut()}>Sign out</Button>
          </div>
        </Panel>
        <DeleteAccount />
      </div>
      <p className="text-[13px] mt-8 flex flex-wrap gap-x-5 gap-y-2" style={{ color: 'var(--text-muted)' }}>
        <a className="hover:text-[var(--text)]" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        <a className="hover:text-[var(--text)]" href="/privacy">Privacy</a>
        <a className="hover:text-[var(--text)]" href="/terms">Terms</a>
      </p>
    </Page>
  );
}

// The link is shown once, when it is made: the server keeps only its hash.
function ClaudeLink({ connectedAt, onConnected }: { connectedAt: string | null; onConnected: (at: string | null) => void }) {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const make = async () => {
    setBusy(true);
    setError('');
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
  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-3">
        <Claude className="w-5 h-5 flex-shrink-0" />
        <p className="text-[15px] font-medium flex-1 min-w-0" style={{ color: 'var(--text)' }}>Claude</p>
        {connectedAt && <Button size="sm" variant="text" onClick={off}>Turn off</Button>}
        <Button size="sm" variant={connectedAt ? 'ghost' : 'primary'} onClick={make} disabled={busy}>{connectedAt ? 'New link' : 'Get link'}</Button>
      </div>
      {link ? (
        <div className="mt-4">
          <div className="flex gap-2">
            <input readOnly value={link} aria-label="Your link" className="field flex-1 min-w-0" onFocus={e => e.currentTarget.select()} />
            <Button variant="primary" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setError('Select the link and copy it.'); } }}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <p className="text-[13px] mt-3" style={{ color: 'var(--text-muted)' }}>In Claude open Settings, Connectors, Add custom connector and paste it. It is shown only now, so keep it private.</p>
        </div>
      ) : (
        <p className="text-[13px] mt-2" style={{ color: 'var(--text-muted)' }}>
          {connectedAt ? `Link made ${new Date(connectedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}. A new one replaces it.` : 'Ask Claude about your boards, add accounts and save notes from any chat.'}
        </p>
      )}
      {error && <p className="text-[13px] mt-3" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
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
      ) : step === 'sure' ? <Confirm text="Your boards and notes go with it, for good." yes="Delete account" onYes={go} onNo={() => setStep('idle')} />
        : <p className="text-[14px]" style={{ color: 'var(--text-muted)' }}>Deleting</p>}
      {error && <p className="text-[13px] mt-3" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
    </Panel>
  );
}
