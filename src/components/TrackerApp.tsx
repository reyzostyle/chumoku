import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddCircleOutlineIcon as Plus, NotesOutlineIcon as Notes, SettingsOutlineIcon as Settings, Widget5OutlineIcon as Boards, WidgetOutlineIcon as Mark } from '@solar-icons/react';
import { NETWORKS, tracker, type Account, type Board, type Note, type Post, type Target, type TrackerState } from '../lib/tracker';
import { AccountSheet } from './AccountSheet';
import type { Exchange } from './AskBoard';
import { BoardView, type BoardActions } from './BoardView';
import { NotesView } from './NotesView';
import { SettingsView } from './SettingsView';
import { Button, Loading, Page } from './Page';

// The whole product after signing in (2026-12-17): boards of accounts, notes and
// settings. The address holds where you are (#/b/<id>, #/notes, #/settings), so
// Back and a reload both do what they should.

type Place = { at: 'board'; id: string | null } | { at: 'notes' } | { at: 'settings' };
const readPlace = (): Place => {
  const [, at, id] = window.location.hash.split('/');
  return at === 'notes' || at === 'settings' ? { at } : { at: 'board', id: id ?? null };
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
  const [threads, setThreads] = useState<Record<string, Exchange[]>>({});
  const [asking, setAsking] = useState<{ board: string; q: string } | null>(null);
  const main = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    setError('');
    try { setData(await tracker<TrackerState>('open', {}, 'Could not open your boards.')); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);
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
      const b = await tracker<Board>('board.new', { name: data?.boards.length ? 'New board' : 'My accounts' });
      patch(d => ({ ...d, boards: [...d.boards, b] }));
      go(`#/b/${b.id}`);
    } catch (e) { setToast((e as Error).message); }
  };

  const ask = async (b: Board, q: string) => {
    setAsking({ board: b.id, q });
    const before = threads[b.id] ?? [];
    let next: Exchange;
    try { next = { q, a: (await tracker<{ answer: string }>('ask', { board: b.id, question: q, earlier: before.filter(x => !x.failed) }, 'No answer came back. Try again.')).answer }; }
    catch (e) { next = { q, a: (e as Error).message, failed: true }; }
    setThreads(t => ({ ...t, [b.id]: [...(t[b.id] ?? []), next] }));
    setAsking(null);
  };

  const saveNote = async (note: { id?: string; text: string; url?: string }) => {
    try {
      const saved = await tracker<Note>('note.save', note, 'The note was not saved.');
      patch(d => ({ ...d, notes: note.id ? d.notes.map(n => (n.id === saved.id ? saved : n)) : [saved, ...d.notes] }));
    } catch (e) { setToast((e as Error).message); throw e; }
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
    ask: q => { ask(b, q); },
    keep: text => saveNote({ text }),
  });

  if (!data) {
    return (
      <div style={{ background: 'var(--bg-app)', minHeight: '100dvh' }}>
        <Page>{error ? <div className="flex flex-col items-start gap-4"><p className="text-[15px]" style={{ color: 'var(--text-muted)' }}>{error}</p><Button size="sm" onClick={load}>Try again</Button></div> : <Loading rows={4} />}</Page>
      </div>
    );
  }

  const sheet = account ? data.accounts.find(a => a.id === account) : null;
  const here = board ? `#/b/${board.id}` : '#/';
  return (
    <div className="app">
      <aside className="rail">
        <a href="#/" className="rail-brand"><Mark className="w-4 h-4" />Chumoku</a>
        <nav aria-label="Boards" className="flex-1 overflow-y-auto">
          {data.boards.map(b => <a key={b.id} href={`#/b/${b.id}`} className="rail-link" aria-current={board?.id === b.id ? 'page' : undefined}><span className="truncate">{b.name}</span></a>)}
          <button type="button" className="rail-link" data-quiet="true" onClick={newBoard}><Plus className="w-4 h-4" />New board</button>
        </nav>
        <nav aria-label="More" className="rail-foot">
          <a href="#/notes" className="rail-link" aria-current={place.at === 'notes' ? 'page' : undefined}><Notes className="w-4 h-4" />Notes</a>
          <a href="#/settings" className="rail-link" aria-current={place.at === 'settings' ? 'page' : undefined}><Settings className="w-4 h-4" />Settings</a>
        </nav>
      </aside>

      <main ref={main} className="app-main">
        {/* On a phone the boards are a strip above the page. */}
        {place.at === 'board' && (
          <nav aria-label="Boards" className="strip">
            {data.boards.map(b => <a key={b.id} href={`#/b/${b.id}`} className="chip" data-on={board?.id === b.id}>{b.name}</a>)}
            <button type="button" className="chip" onClick={newBoard} aria-label="New board"><Plus className="w-3.5 h-3.5" /></button>
          </nav>
        )}
        {place.at === 'notes' ? <NotesView notes={data.notes} onSave={saveNote} onDelete={id => { patch(d => ({ ...d, notes: d.notes.filter(n => n.id !== id) })); attempt(tracker('note.delete', { id })); }} />
          : place.at === 'settings' ? <SettingsView connectedAt={data.connectedAt} onConnected={at => patch(d => ({ ...d, connectedAt: at }))} />
          : board ? (
            <BoardView
              board={board} accounts={onBoard} reading={reading} failed={failed} thread={threads[board.id] ?? []}
              asking={asking?.board === board.id ? asking.q : null} act={actions(board)}
            />
          ) : <Page><Button variant="primary" className="self-start" onClick={newBoard}>New board</Button></Page>}
      </main>

      <nav className="dock" aria-label="Main">
        <div>
          <a href={here} aria-current={place.at === 'board' ? 'page' : undefined}><Boards className="w-5 h-5" />Boards</a>
          <a href="#/notes" aria-current={place.at === 'notes' ? 'page' : undefined}><Notes className="w-5 h-5" />Notes</a>
          <a href="#/settings" aria-current={place.at === 'settings' ? 'page' : undefined}><Settings className="w-5 h-5" />Settings</a>
        </div>
      </nav>

      {sheet && board && (
        <AccountSheet
          account={sheet} onClose={() => setAccount(null)}
          onWhy={(p: Post) => {
            setAccount(null);
            ask(board, `Why did "${p.title.slice(0, 80) || 'this post'}" on ${NETWORKS[sheet.network].name} (${p.at.slice(0, 10)}) do the way it did?${p.video ? ' Watch it.' : ''}`);
            setTimeout(() => main.current?.scrollTo({ top: main.current.scrollHeight, behavior: 'smooth' }), 60);
          }}
          onKeep={p => saveNote({ text: p.title || 'Untitled', url: p.url })}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
