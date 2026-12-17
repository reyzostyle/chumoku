import { useMemo, useState } from 'react';
import type { Award } from '../lib/cards';
import { mark, totals, type Account, type TrackerEvent } from '../lib/tracker';
import { Button } from './Page';
import { Medal } from './Share';

const FIRST = 12;

// The highest mark each account has passed, and the one they passed together.
export function Awards({ accounts, events, onShare }: { accounts: Account[]; events: TrackerEvent[]; onShare: (award: Award) => void }) {
  const [all, setAll] = useState(false);
  const list = useMemo(() => {
    const out: Award[] = [];
    for (const account of accounts) {
      for (const word of ['followers', 'views'] as const) {
        const e = events.filter(x => x.account_id === account.id && x.kind === word).sort((x, y) => y.n - x.n)[0];
        if (e) out.push({ n: e.n, word, account, title: e.post?.title, at: e.at });
      }
    }
    out.sort((x, y) => y.n - x.n);
    const together = accounts.length > 1 ? mark(totals(accounts, 30).followers.value ?? 0) : null;
    if (together) out.unshift({ n: together, word: 'followers', account: null, at: '' });
    return out;
  }, [accounts, events]);
  if (!list.length) return <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>The first one comes at 100 followers</p>;
  return (
    <>
      <div className="medals">{(all ? list : list.slice(0, FIRST)).map(a => <Medal key={`${a.account?.id}${a.word}`} award={a} onClick={() => onShare(a)} />)}</div>
      {!all && list.length > FIRST && <Button variant="text" size="sm" className="mt-5" onClick={() => setAll(true)}>Show all {list.length}</Button>}
    </>
  );
}
