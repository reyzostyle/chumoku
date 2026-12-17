import { useMemo, useState } from 'react';
import { NETWORKS, NETWORK_IDS, fromName, parseLink, shownHandle, type Network, type Target } from '../lib/tracker';
import { PENDING_ADD_KEY, peek, take } from '../lib/intents';
import { NetworkIcon } from './NetworkIcon';
import { Button } from './Page';

// One field takes everything: a link says its own network, several can be pasted
// at once, and a bare @name goes to every network picked below it - the same
// person is usually @name in four places.
export function AddAccounts({ onAdd, onCancel }: { onAdd: (targets: Target[]) => Promise<void>; onCancel?: () => void }) {
  const [input, setInput] = useState(() => peek(PENDING_ADD_KEY) ?? '');
  const [more, setMore] = useState(false);
  const [picked, setPicked] = useState<Network[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const { targets, names } = useMemo(() => {
    const found = new Map<string, Target>();
    const names: string[] = [];
    for (const word of input.split(/[\s,]+/).filter(Boolean)) {
      const link = parseLink(word);
      if (link) found.set(`${link.network}:${link.handle}`, link);
      else if (!/[/:]/.test(word) || /^(r|u)\/\w/.test(word)) names.push(word);
    }
    for (const name of names) {
      for (const n of picked) {
        const t = fromName(n, name);
        if (t) found.set(`${t.network}:${t.handle}`, t);
      }
    }
    return { targets: [...found.values()], names };
  }, [input, picked]);

  // A name with nowhere to look for it would be dropped without a word.
  const asksWhere = names.length > 0 && !picked.length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targets.length || asksWhere || busy) return;
    setBusy(true);
    setError('');
    try { await onAdd(targets); take(PENDING_ADD_KEY); setInput(''); setPicked([]); }
    catch (err) { setError(err instanceof Error ? err.message : 'That did not work. Try again.'); }
    finally { setBusy(false); }
  };

  const unreadable = input.trim() !== '' && !targets.length && !names.length;
  return (
    <form onSubmit={submit}>
      <div className="flex gap-2">
        <input
          value={input} onChange={e => setInput(e.target.value)} autoFocus disabled={busy}
          placeholder="@name or profile links" aria-label="@name or profile links"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} className="field flex-1 min-w-0"
        />
        <Button type="submit" variant="primary" disabled={!targets.length || asksWhere || busy}>
          {busy ? 'Adding' : targets.length > 1 ? `Add ${targets.length}` : 'Add'}
        </Button>
        {onCancel && <Button variant="ghost" onClick={() => { take(PENDING_ADD_KEY); onCancel(); }} className="hidden sm:inline-flex">Cancel</Button>}
      </div>
      <p className="text-[13px] mt-4 mb-2" style={{ color: asksWhere ? 'var(--text)' : 'var(--text-muted)' }}>
        {unreadable ? 'That is not a profile link' : names.length ? `Where is ${names[0].startsWith('@') ? names[0] : `@${names[0]}`}?` : 'Networks'}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {NETWORK_IDS.filter((n, i) => (NETWORKS[n].bare || !names.length) && (more || i < 4 || picked.includes(n) || targets.some(t => t.network === n))).map(n => {
          const linked = targets.some(t => t.network === n);
          const on = picked.includes(n) || linked;
          return (
            <button
              key={n} type="button" data-on={on} aria-pressed={on} className="chip net"
              onClick={() => setPicked(p => (p.includes(n) ? p.filter(x => x !== n) : [...p, n]))}
            >
              <NetworkIcon network={n} className="w-3.5 h-3.5" />{NETWORKS[n].name}
            </button>
          );
        })}
        {!more && <button type="button" className="chip net" onClick={() => setMore(true)}>{NETWORK_IDS.length - 4} more</button>}
      </div>
      {targets.length > 1 && (
        <p className="text-[13px] mt-4 break-words" style={{ color: 'var(--text-muted)' }}>
          {targets.map(t => `${NETWORKS[t.network].name} ${shownHandle(t.network, t.handle)}`.trim()).join(', ')}
        </p>
      )}
      {error && <p className="text-[13px] mt-4" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
    </form>
  );
}
