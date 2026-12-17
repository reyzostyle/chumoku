import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddCircleOutlineIcon as Plus, ChatRoundLineOutlineIcon as Chat, CloseCircleOutlineIcon as Close, SettingsOutlineIcon as Settings, Widget5OutlineIcon as Boards, WidgetOutlineIcon as Mark } from '@solar-icons/react';
import { NETWORKS, PLANS, tracker, type Account, type Board, type Exchange, type Post, type Target, type TrackerState } from '../lib/tracker';
import { AccountSheet } from './AccountSheet';
import { BoardView, cardName, type BoardActions } from './BoardView';
import { ChatView } from './ChatView';
import { newsOf, type News } from '../lib/news';
import { Overview } from './Overview';
import { SettingsView } from './SettingsView';
import { Share, type Shared } from './Share';
import { Button, Loading, Page } from './Page';

// The whole product after signing in (2026-12-17): tables of accounts, a chat
// about them and settings. The address holds where you are (#/b/<id>, #/all,
// #/chat, #/settings), so Back and a reload both do what they should.

type Place = { at: 'board'; id: string | null } | { at: 'all' | 'chat' | 'settings' };
const readPlace = (): Place => {
  const [, at, id] = window.location.hash.split('/');
  return at === 'all' || at === 'chat' || at === 'settings' ? { at } : { at: 'board', id: id ?? null };
};
const go = (hash: string) => { window.location.hash = hash; };

const STALE_MS = 12 * 3_600_000;
const AT_ONCE = 4;
const without = (s: Set<string>, id: string) => { const n = new Set(s); n.delete(id); return n; };

export function TrackerApp() {
  const [data, setData] = useState<TrackerState | null>(null);
  const [place, setPlace] = useState(readPlace);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [reading, setReading] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState<Set<string>>(new Set());
  const [account, setAccount] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [unanswered, setUnanswered] = useState<{ q: string; why: string } | null>(null);
  const [share, setShare] = useState<Shared | null>(null);
  const [dropped, setDropped] = useState(0);   // only so that a dismissed line goes away
  const main = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    setError('');
    try { setData(await tracker<TrackerState>('open', {}, 'Could not open your tables.')); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  // Back from paying: the plan changes when Stripe tells the server, which can
  // be a moment after the person is already here.
  const paid = useRef(new URLSearchParams(window.location.search).has('checkout') ? 6 : 0);
  useEffect(() => {
    if (!data || !paid.current) return;
    if (data.plan.name !== 'free') { paid.current = 0; window.history.replaceState(null, '', `/${window.location.hash}`); setToast(`You have ${PLANS[data.plan.name].label}`); return; }
    const t = setTimeout(() => { paid.current--; load(); }, 2000);
    return () => clearTimeout(t);
  }, [data, load]);
  useEffect(() => {
    const on = () => { setPlace(readPlace()); setAccount(null); main.current?.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 5000); return () => clearTimeout(t); }, [toast]);

  const patch = useCallback((f: (d: TrackerState) => TrackerState) => setData(d => (d ? f(d) : d)), []);
  const put = useCallback((list: Account[]) => patch(d => ({
    ...d, accounts: [...d.accounts.filter(a => !list.some(x => x.id === a.id)), ...list],
  })), [patch]);

  // ── Reading: a few at a time, each row filling in as it arrives ────────────
  const queue = useRef<{ id: string; force: boolean }[]>([]);
  const running = useRef(0);
  const pump = useCallback(() => {
    while (running.current < AT_ONCE && queue.current.length) {
      const { id, force } = queue.current.shift()!;
      running.current++;
      tracker<Account>('read', { account: id, force })
        .then(a => put([a]))
        .catch(() => setFailed(s => new Set(s).add(id)))
        .finally(() => { running.current--; setReading(s => without(s, id)); pump(); });
    }
  }, [put]);
  const read = useCallback((ids: string[], force = false) => {
    if (!ids.length) return;
    setReading(s => new Set([...s, ...ids]));
    setFailed(s => new Set([...s].filter(x => !ids.includes(x))));
    queue.current.push(...ids.map(id => ({ id, force })));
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
    if (!board || visited.current === board.id) return;
    visited.current = board.id;
    read(onBoard.filter(a => a.problem !== 'not_found' && (!a.synced_at || Date.now() - Date.parse(a.synced_at) > STALE_MS)).map(a => a.id));
  }, [board, onBoard, read]);

  // ── Changing things: shown at once, taken back if the server says no ───────
  const attempt = async (work: Promise<unknown>) => { try { await work; } catch (e) { setToast((e as Error).message); load(); } };

  const newBoard = async () => {
    try {
      const b = await tracker<Board>('board.new', { name: data?.boards.length ? 'New table' : 'My accounts' });
      patch(d => ({ ...d, boards: [...d.boards, b] }));
      go(`#/b/${b.id}`);
    } catch (e) { setToast((e as Error).message); }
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
    remove: () => { patch(d => ({ ...d, boards: d.boards.filter(x => x.id !== b.id) })); go('#/'); attempt(tracker('board.delete', { board: b.id })); },
    add: async (targets: Target[]) => {
      const added = await tracker<Account[]>('add', { board: b.id, accounts: targets });
      put(added);
      patch(d => ({ ...d, boards: d.boards.map(x => (x.id === b.id ? { ...x, accounts: [...new Set([...x.accounts, ...added.map(a => a.id)])] } : x)) }));
      read(added.map(a => a.id));
    },
    drop: id => { patch(d => ({ ...d, boards: d.boards.map(x => (x.id === b.id ? { ...x, accounts: x.accounts.filter(y => y !== id) } : x)) })); attempt(tracker('remove', { board: b.id, account: id })); },
    refresh: () => read(b.accounts, true),
    open: setAccount,
    share: setShare,
  });

  if (!data) {
    return (
      <div style={{ background: 'var(--bg-app)', minHeight: '100dvh' }}>
        <Page>{error ? <div className="flex flex-col items-start gap-4"><p className="text-[15px]" style={{ color: 'var(--text-muted)' }}>{error}</p><Button size="sm" onClick={load}>Try again</Button></div> : <Loading rows={4} />}</Page>
      </div>
    );
  }

  const news = dropped >= 0 && board && !reading.size ? newsOf(onBoard, data.events) : null;
  const openNews = (n: News) => { setShare(n.award ? { award: n.award } : { recap: n.recap!, name: cardName(board!, onBoard), accounts: onBoard }); n.seen(); setDropped(x => x + 1); };
  const sheet = account ? data.accounts.find(a => a.id === account) : null;
  const here = board ? `#/b/${board.id}` : '#/';
  return (
    <div className="app">
      <aside className="rail">
        <a href="#/" className="rail-brand"><Mark className="w-4 h-4" />Chumoku</a>
        <nav aria-label="Tables" className="flex-1 overflow-y-auto">
          {data.boards.length > 1 && <a href="#/all" className="rail-link" aria-current={place.at === 'all' ? 'page' : undefined}>Everything</a>}
          {data.boards.map(b => <a key={b.id} href={`#/b/${b.id}`} className="rail-link" aria-current={board?.id === b.id ? 'page' : undefined}><span className="truncate">{b.name}</span></a>)}
          <button type="button" className="rail-link" data-quiet="true" onClick={newBoard}><Plus className="w-4 h-4" />New table</button>
        </nav>
        <nav aria-label="More" className="rail-foot">
          <a href="#/chat" className="rail-link" aria-current={place.at === 'chat' ? 'page' : undefined}><Chat className="w-4 h-4" />Chat</a>
          <a href="#/settings" className="rail-link" aria-current={place.at === 'settings' ? 'page' : undefined}><Settings className="w-4 h-4" />Settings</a>
        </nav>
      </aside>

      <main ref={main} className="app-main">
        {/* On a phone the tables are a strip above the page. */}
        {(place.at === 'board' || place.at === 'all') && (
          <nav aria-label="Tables" className="strip">
            {data.boards.length > 1 && <a href="#/all" className="chip" data-on={place.at === 'all'}>Everything</a>}
            {data.boards.map(b => <a key={b.id} href={`#/b/${b.id}`} className="chip" data-on={board?.id === b.id}>{b.name}</a>)}
            <button type="button" className="chip" onClick={newBoard} aria-label="New table"><Plus className="w-3.5 h-3.5" /></button>
          </nav>
        )}
        {news && place.at === 'board' && (
          <div className="news">
            <p>{news.text}</p>
            <Button size="sm" variant="secondary" onClick={() => openNews(news)}>{news.award ? 'Share' : 'See it'}</Button>
            <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => { news.seen(); setDropped(x => x + 1); }}><Close className="w-4 h-4" /></button>
          </div>
        )}
        {place.at === 'chat' ? <ChatView chat={data.chat} asking={asking} failed={unanswered} plan={data.plan} onAsk={ask} onClear={() => { patch(d => ({ ...d, chat: [] })); setUnanswered(null); attempt(tracker('chat.clear')); }} />
          : place.at === 'settings' ? <SettingsView data={data} onConnected={at => patch(d => ({ ...d, connectedAt: at }))} />
          : place.at === 'all' ? <Overview boards={data.boards} accounts={data.accounts} />
          : board ? (
            <BoardView
              board={board} accounts={onBoard} events={data.events} reading={reading} failed={failed} act={actions(board)}
            />
          ) : <Page><Button variant="primary" className="self-start" onClick={newBoard}>New table</Button></Page>}
      </main>

      <nav className="dock" aria-label="Main">
        <div>
          <a href={here} aria-current={place.at === 'board' || place.at === 'all' ? 'page' : undefined}><Boards className="w-5 h-5" />Accounts</a>
          <a href="#/chat" aria-current={place.at === 'chat' ? 'page' : undefined}><Chat className="w-5 h-5" />Chat</a>
          <a href="#/settings" aria-current={place.at === 'settings' ? 'page' : undefined}><Settings className="w-5 h-5" />Settings</a>
        </div>
      </nav>

      {sheet && board && (
        <AccountSheet
          account={sheet} onClose={() => setAccount(null)}
          onWhy={(p: Post) => {
            go('#/chat');
            ask(`Why did "${p.title.slice(0, 80) || 'this post'}" on ${NETWORKS[sheet.network].name} (${p.at.slice(0, 10)}) do the way it did?${p.video ? ' Watch it.' : ''}`);
          }}
        />
      )}
      {share && <Share what={share} onClose={() => setShare(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
