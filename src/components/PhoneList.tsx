import { useState } from 'react';
import { AltArrowDownOutlineIcon as Down } from '@solar-icons/react';
import { NETWORKS, ago, change, changeText, count, gain, shown, shownHandle, cell, sortAccounts, totals, type Account, type Board, type Column } from '../lib/tracker';
import { Avatar } from './BoardView';
import { Delta } from './Delta';
import { NetworkIcon } from './NetworkIcon';

// What a phone gets instead of the table: who it is, when they last posted, and
// the two numbers that matter. Everything else is one tap away.
const TWO: Column[] = ['followers', 'views'];

function Num({ children, by, text }: { children: React.ReactNode; by?: number | null; text?: string }) {
  return <span className="pl-num">{children}<Delta by={by ?? null} text={text ?? ''} /></span>;
}

export function AccountList({ board, accounts, reading, failed, onSort, onOpen }: {
  board: Board; accounts: Account[]; reading: Set<string>; failed: Set<string>; onSort: (c: Column | null) => void; onOpen: (id: string) => void;
}) {
  return (
    <div className="pl sm:hidden">
      <div className="pl-head">
        <span />
        {TWO.map(c => <button key={c} type="button" data-on={board.sort === c} onClick={() => onSort(board.sort === c ? null : c)}>{c === 'followers' ? 'Followers' : 'Views'}{board.sort === c && <Down className="w-3 h-3" />}</button>)}
      </div>
      {sortAccounts(accounts, board).map(a => {
        const { name } = NETWORKS[a.network], last = cell(a, 'last', board.period).value, waiting = reading.has(a.id) && !a.synced_at;
        const won = gain(a, board.period), by = change([a], 'views', board.period);
        const under = a.problem === 'not_found' ? 'Not found' : failed.has(a.id) && !a.synced_at ? 'Could not read it' : a.problem === 'private' ? 'Private' : last != null ? `Posted ${ago(last)}` : name;
        return (
          <button key={a.id} type="button" className="pl-row" onClick={() => onOpen(a.id)}>
            <Avatar account={a} size={44} />
            <span className="pl-who"><b>{a.name || shownHandle(a.network, a.handle) || name}</b><small>{under}</small></span>
            {waiting ? TWO.map(c => <span key={c} className="pl-num"><span className="sk inline-block h-4 w-12 rounded" /></span>) : <>
              <Num by={won?.value} text={count(Math.abs(won?.value ?? 0))}>{shown(cell(a, 'followers', board.period))}</Num>
              <Num by={by} text={changeText(by)}>{shown(cell(a, 'views', board.period))}</Num>
            </>}
          </button>
        );
      })}
    </div>
  );
}

export function TableList({ boards, of }: { boards: Board[]; of: (b: Board) => Account[] }) {
  return (
    <div className="pl sm:hidden">
      <div className="pl-head"><span /><span>Followers</span><span>Views</span></div>
      {boards.map(b => {
        const list = of(b), t = totals(list, 30), by = change(list, 'views', 30);
        return (
          <a key={b.id} href={`#/b/${b.id}`} className="pl-row">
            <span className="pl-who"><b>{b.name}</b><small className="!flex items-center gap-1.5">
              {list.length ? [...new Set(list.map(a => a.network))].slice(0, 5).map(n => <NetworkIcon key={n} network={n} className="w-3 h-3" />) : 'No accounts yet'}
            </small></span>
            <Num by={t.gained} text={count(Math.abs(t.gained ?? 0))}>{shown(t.followers)}</Num>
            <Num by={by} text={changeText(by)}>{shown(t.views)}</Num>
          </a>
        );
      })}
    </div>
  );
}

// The rest of an account's numbers, and the way out of the table.
export function PhoneFacts({ account: a, board }: { account: Account; board: Board }) {
  const facts: [string, Column][] = [['Views', 'views'], ['Usual views', 'usual'], ['Posts', 'posts'], ['Followers', 'followers'], ['Likes', 'likes'], ['Comments', 'comments']];
  return (
    <dl className="facts sm:hidden">
      {facts.map(([label, c]) => <div key={c}><dt>{label}</dt><dd>{shown(cell(a, c, board.period))}</dd></div>)}
    </dl>
  );
}

export function PhoneRemove({ onRemove }: { onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  return <button type="button" className="pl-out sm:hidden" onClick={() => (sure ? onRemove() : setSure(true))} onBlur={() => setSure(false)}>{sure ? 'Tap again to remove' : 'Remove from this table'}</button>;
}
