import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AddCircleOutlineIcon as Plus, AltArrowDownOutlineIcon as Down, CloseCircleOutlineIcon as Close,
  RefreshOutlineIcon as Spin, ShareOutlineIcon as ShareIcon, TrashBinMinimalisticOutlineIcon as Trash, TuningOutlineIcon as Tune,
} from '@solar-icons/react';
import {
  COLUMNS, COLUMN_IDS, NETWORKS, ago, cell, cellText, gain, mark, picture, profileUrl, shown, shownHandle, signed, sortAccounts, totals,
  type Account, type Board, type Column, type Period, type Target, type TrackerEvent,
} from '../lib/tracker';
import { Check } from './BrandIcons';
import { NetworkIcon } from './NetworkIcon';
import { AddAccounts } from './AddAccounts';
import { useReorder } from './Reorder';
import { Button, Collapse, Page, Section, Seg } from './Page';
import { Medal, type Shared } from './Share';
import type { Award } from '../lib/cards';

export interface BoardActions {
  save: (change: Partial<Pick<Board, 'name' | 'columns' | 'sort' | 'period' | 'accounts'>>) => void;
  remove: () => void;
  add: (targets: Target[]) => Promise<void>;
  drop: (account: string) => void;
  refresh: () => void;
  open: (account: string) => void;
  share: (what: Shared) => void;
}

export function BoardView({ board, accounts, events, reading, failed, act }: {
  board: Board; accounts: Account[]; events: TrackerEvent[]; reading: Set<string>; failed: Set<string>; act: BoardActions;
}) {
  const [adding, setAdding] = useState(false);
  const busy = accounts.some(a => reading.has(a.id));
  const oldest = accounts.reduce<number | null>((m, a) => {
    const t = a.synced_at ? Date.parse(a.synced_at) : null;
    return t != null && (m == null || t < m) ? t : m;
  }, null);

  return (
    <Page>
      <header className="mb-6 sm:mb-8">
        <div className="flex items-center gap-4">
          <div className="flex-1 min-w-0"><Title key={board.id} name={board.name} onSave={name => act.save({ name })} /></div>
          {accounts.length > 0 && <Button variant="primary" size="sm" disabled={oldest == null} onClick={() => act.share({ recap: board.period, name: cardName(board, accounts), accounts })}><ShareIcon className="w-3.5 h-3.5" />Share</Button>}
        </div>
        {accounts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <Seg<'7' | '30'> options={[{ id: '7', label: <>7<span className="sm:hidden">d</span><span className="hidden sm:inline"> days</span></> }, { id: '30', label: <>30<span className="sm:hidden">d</span><span className="hidden sm:inline"> days</span></> }]} value={board.period === 7 ? '7' : '30'} onChange={v => act.save({ period: v === '7' ? 7 : 30 })} />
            <ColumnsMenu board={board} onSave={act.save} onDelete={act.remove} />
            <Button variant="text" size="sm" onClick={act.refresh} disabled={busy} title="Refresh" aria-label="Refresh" className="ml-1.5">
              <Spin className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />{busy ? 'Reading' : oldest != null ? ago(oldest) : 'Refresh'}
            </Button>
          </div>
        )}
      </header>

      {accounts.length === 0 ? (
        <div className="plate p-5 sm:p-6"><AddAccounts onAdd={act.add} /></div>
      ) : (<>
        <Stats accounts={accounts} period={board.period} />
        <div className="plate">
          <BoardTable board={board} accounts={accounts} reading={reading} failed={failed} act={act} />
          <div style={{ borderTop: '1px solid var(--line)' }}>
            <Collapse open={!adding}>
              <button type="button" className="tt-add" onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Add account</button>
            </Collapse>
            <Collapse open={adding}>
              <div className="p-5">{adding && <AddAccounts onAdd={async t => { await act.add(t); setAdding(false); }} onCancel={() => setAdding(false)} />}</div>
            </Collapse>
          </div>
        </div>
        <Awards accounts={accounts} events={events} onShare={award => act.share({ award })} />
      </>)}
    </Page>
  );
}

// A picture is about a person, so the default name gives way to theirs.
export const cardName = (board: Board, accounts: Account[]) =>
  (board.name === 'My accounts' ? accounts.find(a => a.name)?.name : null) ?? board.name;

export function Stats({ accounts, period }: { accounts: Account[]; period: Period }) {
  const t = totals(accounts, period);
  return (
    <dl className="stats">
      <div><dt>Followers</dt><dd>{shown(t.followers)}{!!t.gained && <span className="tt-gain" data-up={t.gained > 0}>{signed(t.gained)}</span>}</dd></div>
      <div><dt>Views</dt><dd>{shown(t.views)}</dd></div>
      <div><dt>Posts</dt><dd>{shown(t.posts)}</dd></div>
    </dl>
  );
}

// The highest mark each account has passed, and the one they passed together.
function Awards({ accounts, events, onShare }: { accounts: Account[]; events: TrackerEvent[]; onShare: (award: Award) => void }) {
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
    if (together) out.unshift({ n: together, word: 'followers', account: null, at: new Date().toISOString() });
    return out;
  }, [accounts, events]);
  if (!list.length) return null;
  return (
    <Section label="Awards">
      <div className="medals">{list.map(a => <Medal key={`${a.account?.id}${a.word}`} award={a} onClick={() => onShare(a)} />)}</div>
    </Section>
  );
}

// The table itself, also the one on the landing page.
export function BoardTable({ board, accounts, reading, failed, act }: {
  board: Board; accounts: Account[]; reading: Set<string>; failed: Set<string>;
  act: Pick<BoardActions, 'save' | 'open'> & Partial<Pick<BoardActions, 'drop'>>;
}) {
  const rows = useMemo(() => sortAccounts(accounts, board), [accounts, board]);
  const drag = useReorder(rows.map(r => r.id), ids => act.save({ accounts: ids }));
  const visible = drag.order.map(id => rows.find(r => r.id === id)).filter((a): a is Account => !!a);
  return (
    <div className="overflow-x-auto">
      <table className="tt">
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Account</span></th>
            {board.columns.map(c => {
              const on = board.sort === c;
              return (
                <th key={c} scope="col" aria-sort={on ? 'descending' : 'none'}>
                  <button type="button" data-on={on} onClick={() => act.save({ sort: on ? null : c })} title={on ? 'Back to your own order' : 'Highest first'}>
                    {COLUMNS[c].label}<Down className="w-3 h-3" />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {visible.map(a => {
            const label = shownHandle(a.network, a.handle) || a.name || NETWORKS[a.network].name;
            return (
              <tr key={a.id} ref={drag.ref(a.id)} data-drag={drag.dragging === a.id} onClick={() => act.open(a.id)}>
                <th scope="row">
                  <span className="flex items-center gap-3 min-w-0">
                    {!board.sort && visible.length > 1 && <span className="tt-grip">{drag.handle(a.id, label)}</span>}
                    <Avatar account={a} />
                    <button type="button" className="min-w-0 text-left" onClick={e => { e.stopPropagation(); act.open(a.id); }}>
                      <span className="block text-[14px] font-medium truncate" style={{ color: 'var(--text)' }}>{a.name || label}</span>
                      <span className="block text-[12px] truncate" style={{ color: 'var(--text-faint)' }}>{a.name ? shownHandle(a.network, a.handle) || NETWORKS[a.network].name : NETWORKS[a.network].name}</span>
                    </button>
                  </span>
                </th>
                <Cells account={a} board={board} reading={reading.has(a.id)} failed={failed.has(a.id)} />
                {act.drop && (<td className="tt-x">
                  <button type="button" className="icon-btn" aria-label={`Remove ${label}`} title="Remove" onClick={e => { e.stopPropagation(); act.drop!(a.id); }}>
                    <Close className="w-4 h-4" />
                  </button>
                </td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Cells({ account: a, board, reading, failed }: { account: Account; board: Board; reading: boolean; failed: boolean }) {
  // A row says one thing across instead of a dash per column when there is
  // nothing to show yet, or ever.
  const say = a.problem === 'not_found' ? 'Not found' : failed && !a.synced_at ? 'Could not read it. Refresh to try again' : null;
  if (say) return <td colSpan={board.columns.length} style={{ color: 'var(--text-muted)' }}>{say}</td>;
  return (
    <>
      {board.columns.map(c => {
        if (reading && !a.synced_at) return <td key={c}><span className="sk inline-block h-3 w-12 rounded" /></td>;
        if (a.problem === 'private' && c !== 'followers') return <td key={c} style={{ color: 'var(--text-faint)' }}>{c === board.columns.find(x => x !== 'followers') ? 'Private' : ''}</td>;
        const value = cell(a, c, board.period).value;
        const won = c === 'followers' ? gain(a, board.period) : null;
        return (
          <td key={c} title={c === 'followers' ? value?.toLocaleString('en-US') : undefined} style={{ color: value == null ? 'var(--text-faint)' : undefined }}>
            {cellText(a, c, board.period)}
            {!!won?.value && <span className="tt-gain" data-up={won.value > 0} title={`Since ${new Date(`${won.since}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}>{signed(won.value)}</span>}
          </td>
        );
      })}
    </>
  );
}

export function Avatar({ account: a, size = 36 }: { account: Account; size?: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <span className="ava" style={{ width: size, height: size }}>
      {a.avatar && broken !== a.avatar
        ? <img src={picture(a.avatar, size)} alt="" loading="lazy" onError={() => setBroken(a.avatar)} />
        : <span>{(a.name || a.handle.replace(/^\w+\//, '')).slice(0, 1).toUpperCase()}</span>}
      <i title={NETWORKS[a.network].name}><NetworkIcon network={a.network} className="w-2.5 h-2.5" /></i>
    </span>
  );
}

export const openProfile = (a: Account) => profileUrl(a.network, a.handle);

// The title is the field: click it, type, leave.
function Title({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [text, setText] = useState(name);
  const commit = () => { const t = text.trim(); if (!t) setText(name); else if (t !== name) onSave(t); };
  return (
    <h1 className="t-title">
      <input
        value={text} maxLength={60} aria-label="Table name" className="title-field" style={{ width: `${Math.max(4, text.length + 1)}ch` }}
        onChange={e => setText(e.target.value)} onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setText(name); } }}
      />
    </h1>
  );
}

// What the table shows and in what order. The first one is what a phone shows
// without scrolling.
function ColumnsMenu({ board, onSave, onDelete }: { board: Board; onSave: BoardActions['save']; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) { setSure(false); return; }
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const drag = useReorder(board.columns, ids => onSave({ columns: ids as Column[] }));
  const off = COLUMN_IDS.filter(c => !board.columns.includes(c));
  return (
    <div ref={box} className="relative">
      <Button variant="ghost" size="sm" onClick={() => setOpen(o => !o)} aria-expanded={open}><Tune className="w-3.5 h-3.5" />Columns</Button>
      {open && (
        <div className="pop animate-scale-in">
          {(drag.order as Column[]).map(c => (
            <div key={c} ref={drag.ref(c)} className="pop-row" data-drag={drag.dragging === c}>
              <button type="button" className="flex-1 flex items-center gap-2.5 text-left" disabled={board.columns.length === 1} onClick={() => onSave({ columns: board.columns.filter(x => x !== c), ...(board.sort === c ? { sort: null } : {}) })}>
                <span className="tick" data-on="true"><Check className="w-3 h-3" /></span>{COLUMNS[c].label}
              </button>
              {drag.handle(c, COLUMNS[c].label)}
            </div>
          ))}
          {off.map(c => (
            <div key={c} className="pop-row" data-off="true">
              <button type="button" className="flex-1 flex items-center gap-2.5 text-left" onClick={() => onSave({ columns: [...board.columns, c] })}>
                <span className="tick" />{COLUMNS[c].label}
              </button>
            </div>
          ))}
          <div className="mt-1.5 pt-1.5" style={{ borderTop: '1px solid var(--line)' }}>
            <button type="button" className="pop-row w-full" style={{ color: 'rgb(var(--danger-rgb))' }} onClick={() => (sure ? onDelete() : setSure(true))}>
              <span className="flex items-center gap-2.5"><Trash className="w-4 h-4" />{sure ? 'Delete it for good?' : 'Delete table'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
