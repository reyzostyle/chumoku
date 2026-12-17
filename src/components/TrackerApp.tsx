import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NETWORKS, PLANS, isOld, isShallow, tracker, type Account, type Board, type Exchange, type Period, type Post, type Target, type TrackerState } from '../lib/tracker';
import { useAuth } from '../contexts/AuthContext';
import { BETA_KEY } from '../lib/brand';
import { keepTables, keptTables } from '../lib/kept';
import { AccountSheet } from './AccountSheet';
import { BoardView, type BoardActions } from './BoardView';
import { ChatView } from './ChatView';
import { Overview } from './Overview';
import { Rail, type Tab } from './Rail';
import { SettingsView } from './SettingsView';
import { UpgradeView } from './UpgradeView';
import { Button, Page } from './Page';
import { Waiting } from './Waiting';

// The whole product after signing in (2026-12-17): tables of accounts, a chat
// about them and settings. The address holds where you are (#/b/<id>, #/all,
// #/chat, #/settings, #/upgrade), so Back and a reload both do what they should.

type Place = { at: 'board'; id: string | null } | { at: 'all' | 'chat' | 'settings' | 'upgrade' };
const readPlace = (): Place => {
  const [, at, id] = window.location.hash.split('/');
  return at === 'all' || at === 'chat' || at === 'settings' || at === 'upgrade' ? { at } : { at: 'board', id: id ?? null };
};
const go = (hash: string) => { window.location.hash = hash; };

const AT_ONCE = 4;
const without = (s: Set<string>, id: string) => { const n = new Set(s); n.delete(id); return n; };

export function TrackerApp() {
  const me = useAuth().user!.id;
  const [data, setData] = useState<TrackerState | null>(() => keptTables(me));
  // Whether the server has answered yet, or these are the numbers from last time.
  const [fresh, setFresh] = useState(false);
  const changes = useRef(0);
  const [place, setPlace] = useState(readPlace);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [reading, setReading] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [account, setAccount] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [unanswered, setUnanswered] = useState<{ q: string; why: string } | null>(null);
  const main = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const code = new URLSearchParams(window.location.search).get('beta') ?? localStorage.getItem(BETA_KEY);
      if (code) {
        const { joined } = await tracker<{ joined: boolean }>('beta', { code });
        localStorage.removeItem(BETA_KEY);
        window.history.replaceState(null, '', `/${window.location.hash}`);
        setToast(joined ? 'Pro is yours, for free' : 'That beta link has no places left');
      }
    } catch { /* tried again next time */ }
    try {
      // Something changed here while the server was answering: ask again, or its
      // answer would take the change back.
      for (let tries = 0; tries < 3; tries++) {
        const before = changes.current, d = await tracker<TrackerState>('open', {}, 'Could not open your tables.');
        if (before !== changes.current && tries < 2) continue;
        setData(d);
        break;
      }
      setFresh(true);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  // Back from paying: the plan changes when Stripe tells the server, which can
  // be a moment after the person is already here.
  const paid = useRef(new URLSearchParams(window.location.search).has('checkout') ? 6 : 0);
  useEffect(() => {
    if (!data || !fresh || !paid.current) return;
    if (data.plan.name !== 'free' && !data.plan.beta) { paid.current = 0; window.history.replaceState(null, '', `/${window.location.hash}`); setToast(`You have ${PLANS[data.plan.name].label}`); return; }
    const t = setTimeout(() => { paid.current--; load(); }, 2000);
    return () => clearTimeout(t);
  }, [data, fresh, load]);
  useEffect(() => {
    const on = () => { setPlace(readPlace()); setAccount(null); main.current?.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 5000); return () => clearTimeout(t); }, [toast]);

  useEffect(() => {
    if (!data || !fresh) return;
    const t = setTimeout(() => keepTables(me, data), 600);
    return () => clearTimeout(t);
  }, [data, fresh, me]);
  // Old numbers on the page and no answer: say so without taking them away.
  useEffect(() => { if (error && data) setToast(error); }, [error, data]);

  const patch = useCallback((f: (d: TrackerState) => TrackerState) => { changes.current++; setData(d => (d ? f(d) : d)); }, []);
  const put = useCallback((list: Account[]) => patch(d => ({
    ...d, accounts: [...d.accounts.filter(a => !list.some(x => x.id === a.id)), ...list],
  })), [patch]);

  // ── Reading: a few at a time, each row filling in as it arrives ────────────
  const queue = useRef<{ id: string; force: boolean; period?: Period }[]>([]);
  const running = useRef(0);
  const pump = useCallback(() => {
    while (running.current < AT_ONCE && queue.current.length) {
      const { id, force, period } = queue.current.shift()!;
      running.current++;
      tracker<Account>('read', { account: id, force, period })
        .then(a => put([a]))
        .catch(() => setFailed(s => new Set(s).add(id)))
        .finally(() => { running.current--; setReading(s => without(s, id)); pump(); });
    }
  }, [put]);
  const read = useCallback((ids: string[], force = false, period?: Period) => {
    if (!ids.length) return;
    setReading(s => new Set([...s, ...ids]));
    setFailed(s => new Set([...s].filter(x => !ids.includes(x))));
    queue.current.push(...ids.map(id => ({ id, force, period })));
    pump();
  }, [pump]);

  const board: Board | null = useMemo(() => {
    if (!data || place.at !== 'board') return null;
    return data.boards.find(b => b.id === place.id) ?? data.boards[0] ?? null;
  }, [data, place]);
  const onBoard = useMemo(() => (board && data ? board.accounts.map(id => data.accounts.find(a => a.id === id)).filter((a): a is Account => !!a) : []), [board, data]);

  // Opening a board reads what has gone old on it, once per visit.
  const visited = useRef<string | null>(null);
  useEffect(() => {
    if (!fresh || !board || visited.current === board.id) return;
    visited.current = board.id;
    read(onBoard.filter(a => a.problem !== 'not_found' && isOld(a)).map(a => a.id));
  }, [fresh, board, onBoard, read]);

  // A long period reaches past the posts that were read: older ones are asked
  // for, once an account.
  const dug = useRef(new Set<string>());
  useEffect(() => {
    if (!fresh || !board) return;
    const ids = onBoard.filter(a => isShallow(a, board.period) && !reading.has(a.id) && !dug.current.has(a.id)).map(a => a.id);
    ids.forEach(id => dug.current.add(id));
    read(ids, false, board.period);
  }, [fresh, board, onBoard, reading, read]);

  // ── Changing things: shown at once, taken back if the server says no ───────
  const attempt = async (work: Promise<unknown>) => { try { await work; } catch (e) { setToast((e as Error).message); load(); } };

  const newBoard = async () => {
    try {
      const b = await tracker<Board>('board.new', { name: data?.boards.length ? 'New table' : 'My accounts' });
      patch(d => ({ ...d, boards: [...d.boards, b] }));
      go(`#/b/${b.id}`);
    } catch (e) { setToast((e as Error).message); }
  };

  const removeBoard = (id: string) => {
    patch(d => ({ ...d, boards: d.boards.filter(x => x.id !== id) }));
    if (board?.id === id) go('#/');
    attempt(tracker('board.delete', { board: id }));
  };

  const ask = async (q: string) => {
    setAsking(q);
    setUnanswered(null);
    try {
      const x = await tracker<Exchange>('chat', { question: q }, 'No answer came back. Try again.');
      patch(d => ({ ...d, chat: [...d.chat, x], plan: { ...d.plan, messages: d.plan.messages + 1 } }));
    } catch (e) { setUnanswered({ q, why: (e as Error).message }); }
    setAsking(null);
  };

  const actions = (b: Board): BoardActions => ({
    save: change => { patch(d => ({ ...d, boards: d.boards.map(x => (x.id === b.id ? { ...x, ...change } : x)) })); attempt(tracker('board.save', { board: b.id, ...change })); },
    remove: removeBoard,
    add: async (targets: Target[]) => {
      const added = await tracker<Account[]>('add', { board: b.id, accounts: targets });
      put(added);
      patch(d => ({ ...d, boards: d.boards.map(x => (x.id === b.id ? { ...x, accounts: [...new Set([...x.accounts, ...added.map(a => a.id)])] } : x)) }));
      read(added.map(a => a.id));
    },
    drop: id => { patch(d => ({ ...d, boards: d.boards.map(x => (x.id === b.id ? { ...x, accounts: x.accounts.filter(y => y !== id) } : x)) })); attempt(tracker('remove', { board: b.id, account: id })); },
    refresh: () => read(b.accounts, true),
    open: setAccount,
    create: newBoard,
  });

  if (!data) {
    return (
      <div className="app">
        <Rail at={place.at === 'all' || place.at === 'board' ? 'accounts' : place.at} here="#/" plan={null} />
        <main className="app-main">
          {error ? <Page><div className="flex flex-col items-start gap-4"><p className="text-[15px]" style={{ color: 'var(--text-muted)' }}>{error}</p><Button size="sm" onClick={load}>Try again</Button></div></Page> : <Waiting at={place.at} />}
        </main>
      </div>
    );
  }

  const sheet = account ? data.accounts.find(a => a.id === account) : null;
  const at: Tab = place.at === 'chat' || place.at === 'settings' || place.at === 'upgrade' ? place.at : 'accounts';
  const here = board ? `#/b/${board.id}` : '#/';
  return (
    <div className="app">
      <Rail at={at} here={here} plan={data.plan.name} />

      <main ref={main} className="app-main">
        {place.at === 'chat' ? <ChatView chat={data.chat} asking={asking} failed={unanswered} plan={data.plan} onAsk={ask} onClear={() => { patch(d => ({ ...d, chat: [] })); setUnanswered(null); attempt(tracker('chat.clear')); }} />
          : place.at === 'settings' ? <SettingsView data={data} onDisconnect={async () => { await tracker('mcp.off'); patch(d => ({ ...d, apps: [] })); }} />
          : place.at === 'upgrade' ? <UpgradeView plan={data.plan} />
          : place.at === 'all' ? <Overview boards={data.boards} accounts={data.accounts} onNew={newBoard} onDelete={removeBoard} />
          : board ? (
            <BoardView
              boards={data.boards} board={board} accounts={onBoard} reading={reading} failed={failed} act={actions(board)}
            />
          ) : <Page><Button variant="primary" className="self-start" onClick={newBoard}>New table</Button></Page>}
      </main>

      {sheet && board && (
        <AccountSheet
          account={sheet} board={board} onClose={() => setAccount(null)} onRemove={() => { setAccount(null); actions(board).drop(sheet.id); }}
          onWhy={(p: Post) => {
            go('#/chat');
            ask(`Why did "${p.title.slice(0, 80) || 'this post'}" on ${NETWORKS[sheet.network].name} (${p.at.slice(0, 10)}) do the way it did?${p.video ? ' Watch it.' : ''}`);
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
