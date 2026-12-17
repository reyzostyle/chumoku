import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AddCircleOutlineIcon as Plus, AltArrowDownOutlineIcon as Down, CloseCircleOutlineIcon as Close,
  RefreshOutlineIcon as Spin, TuningOutlineIcon as Tune,
} from '@solar-icons/react';
import {
  COLUMNS, COLUMN_IDS, NETWORKS, ago, cell, cellText, gain, picture, change, changeText, count, profileUrl, shownHandle, sortAccounts,
  type Account, type Board, type Column, type Target,
} from '../lib/tracker';
import { Check } from './BrandIcons';
import { NetworkIcon } from './NetworkIcon';
import { AddAccounts } from './AddAccounts';
import { useReorder } from './Reorder';
import { Button, Collapse, Page } from './Page';
import { AccountList } from './PhoneList';
import { PeriodPicker } from './PeriodPicker';
import { Delta } from './Delta';
import { Spark, Summary, before } from './Summary';
import { TableTitle } from './TableTitle';

export interface BoardActions {
  save: (change: Partial<Pick<Board, 'name' | 'columns' | 'sort' | 'period' | 'accounts'>>) => void;
  create: () => void;
  remove: (board: string) => void;
  add: (targets: Target[]) => Promise<void>;
  drop: (account: string) => void;
  refresh: () => void;
  open: (account: string) => void;
}

export function BoardView({ boards, board, accounts, reading, failed, act }: {
  boards: Board[]; board: Board; accounts: Account[]; reading: Set<string>; failed: Set<string>; act: BoardActions;
}) {
  const [adding, setAdding] = useState(false);
  const busy = accounts.some(a => reading.has(a.id));
  const oldest = accounts.reduce<number | null>((m, a) => {
    const t = a.synced_at ? Date.parse(a.synced_at) : null;
    return t != null && (m == null || t < m) ? t : m;
  }, null);

  const refresh = (className: string) => (
    <Button variant="text" size="sm" onClick={act.refresh} disabled={busy} title="Refresh" aria-label="Refresh" className={className}>
      <Spin className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />{busy ? 'Reading' : oldest != null ? ago(oldest) : 'Refresh'}
    </Button>
  );
  return (
    <Page>
      <header className="mb-6">
        <div className="flex items-center justify-between gap-4">
          <TableTitle key={board.id} boards={boards} board={board} onNew={act.create} onRename={name => act.save({ name })} onDelete={act.remove} />
          {accounts.length > 0 && refresh('sm:!hidden flex-shrink-0')}
        </div>
        {accounts.length > 0 && (
          <div className="flex items-center gap-2 mt-5 sm:mt-4">
            <PeriodPicker wide value={board.period} onChange={period => act.save({ period })} />
            {refresh('ml-1.5 max-sm:!hidden')}
            <span className="flex-1 max-sm:hidden" />
            <ColumnsMenu board={board} onSave={act.save} />
          </div>
        )}
      </header>

      {accounts.length === 0 ? (
        <div className="card p-5 sm:p-6"><AddAccounts onAdd={act.add} /></div>
      ) : (<>
        <Summary accounts={accounts} period={board.period} />
        <div className="card tt-wrap">
          <AccountList board={board} accounts={accounts} reading={reading} failed={failed} onSort={sort => act.save({ sort })} onOpen={act.open} />
          <div className="max-sm:hidden"><BoardTable board={board} accounts={accounts} reading={reading} failed={failed} act={act} /></div>
          <div>
            <Collapse open={!adding}>
              <button type="button" className="tt-add" onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Add account</button>
            </Collapse>
            <Collapse open={adding}>
              <div className="p-5 sm:p-6" style={{ borderTop: '1px solid var(--line)' }}>{adding && <AddAccounts onAdd={async t => { await act.add(t); setAdding(false); }} onCancel={() => setAdding(false)} />}</div>
            </Collapse>
          </div>
        </div>
      </>)}
    </Page>
  );
}

// The table itself, also the one on the landing page.
export function BoardTable({ board, accounts, reading, failed, act, now }: {
  board: Board; accounts: Account[]; reading: Set<string>; failed: Set<string>;
  act: Pick<BoardActions, 'save' | 'open'> & Partial<Pick<BoardActions, 'drop'>>; now?: number;
}) {
  const rows = useMemo(() => sortAccounts(accounts, board), [accounts, board]);
  const drawn = rows.some(a => a.stats?.daily && Object.keys(a.stats.daily).length);
  const drag = useReorder(rows.map(r => r.id), ids => act.save({ accounts: ids }));
  const visible = drag.order.map(id => rows.find(r => r.id === id)).filter((a): a is Account => !!a);
  return (
    <div className="overflow-x-auto">
      <table className="tt">
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Account</span></th>
            {drawn && <td className="tt-spark" />}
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
            // The second line adds something: the handle, or the network when the name is the handle.
            const under = a.name && label.replace(/^@/, '').toLowerCase() !== a.name.toLowerCase() ? label : NETWORKS[a.network].name;
            return (
              <tr key={a.id} ref={drag.ref(a.id)} data-drag={drag.dragging === a.id} onClick={() => act.open(a.id)}>
                <th scope="row">
                  <span className="flex items-center gap-3 min-w-0">
                    {!board.sort && visible.length > 1 && <span className="tt-grip">{drag.handle(a.id, label)}</span>}
                    <Avatar account={a} />
                    <button type="button" className="min-w-0 text-left" onClick={e => { e.stopPropagation(); act.open(a.id); }}>
                      <span className="block text-[14px] font-medium truncate" style={{ color: 'var(--text)' }}>{a.name || label}</span>
                      <span className="block text-[12px] truncate" style={{ color: 'var(--text-faint)' }}>{under}</span>
                    </button>
                  </span>
                </th>
                {drawn && <td className="tt-spark"><Spark account={a} period={board.period} now={now} /></td>}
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
        const by = c === 'views' || c === 'likes' || c === 'comments' || c === 'posts' ? change([a], c, board.period) : null;
        return (
          <td key={c} title={c === 'followers' ? value?.toLocaleString('en-US') : undefined} style={{ color: value == null ? 'var(--text-faint)' : undefined }}>
            {cellText(a, c, board.period)}
            {won && <Delta by={won.value} text={count(Math.abs(won.value))} title={`Since ${new Date(`${won.since}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`} />}
            <Delta by={by} text={changeText(by)} title={before(board.period)} />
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
        ? <img src={a.avatar.startsWith('/') ? a.avatar : picture(a.avatar, size)} alt="" loading="lazy" onError={() => setBroken(a.avatar)} />
        : <span>{(a.name || a.handle.replace(/^\w+\//, '')).slice(0, 1).toUpperCase()}</span>}
      <i title={NETWORKS[a.network].name}><NetworkIcon network={a.network} className="w-2.5 h-2.5" /></i>
    </span>
  );
}

export const openProfile = (a: Account) => profileUrl(a.network, a.handle);

// What the table shows and in what order. A phone has its own list.
function ColumnsMenu({ board, onSave }: { board: Board; onSave: BoardActions['save'] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const drag = useReorder(board.columns, ids => onSave({ columns: ids as Column[] }));
  const off = COLUMN_IDS.filter(c => !board.columns.includes(c));
  return (
    <div ref={box} className="relative max-sm:hidden">
      <Button variant="ghost" size="sm" onClick={() => setOpen(o => !o)} aria-expanded={open}><Tune className="w-3.5 h-3.5" />Columns</Button>
      {open && (
        <div className="pop pop--right animate-scale-in">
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
        </div>
      )}
    </div>
  );
}
