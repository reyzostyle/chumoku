import { useState } from 'react';
import { CloseCircleOutlineIcon as Close } from '@solar-icons/react';
import { change, changeText, count, shown, totals, type Account, type Board } from '../lib/tracker';
import { Delta } from './Delta';
import { NetworkIcon } from './NetworkIcon';
import { Button, Page } from './Page';
import { TableList } from './PhoneList';
import { Summary, before } from './Summary';
import { TableTitle } from './TableTitle';

// Several tables side by side: one row each, for whoever runs several projects.
export function Overview({ boards, accounts, onNew, onDelete }: { boards: Board[]; accounts: Account[]; onNew: () => void; onDelete: (board: string) => void }) {
  const [sure, setSure] = useState<string | null>(null);
  const of = (b: Board) => b.accounts.map(id => accounts.find(a => a.id === id)).filter((a): a is Account => !!a);
  const all = accounts.filter(a => boards.some(b => b.accounts.includes(a.id)));
  return (
    <Page>
      <header className="mb-6"><TableTitle boards={boards} board={null} onNew={onNew} onDelete={onDelete} /></header>
      <Summary accounts={all} period={30} />
      <div className="card tt-wrap">
      <TableList boards={boards} of={of} />
      <div className="overflow-x-auto max-sm:hidden">
        <table className="tt">
          <thead><tr><th scope="col"><span className="sr-only">Table</span></th>{['Followers', 'Views', 'Likes', 'Posts'].map(h => <th key={h} scope="col"><span className="text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>{h}</span></th>)}<td className="tt-x" /></tr></thead>
          <tbody>
            {boards.map(b => {
              const t = totals(of(b), 30), by = (c: 'views' | 'likes' | 'posts') => { const x = change(of(b), c, 30); return <Delta by={x} text={changeText(x)} title={before(30)} />; };
              return (
                <tr key={b.id} onClick={() => { window.location.hash = `#/b/${b.id}`; }}>
                  <th scope="row">
                    <a href={`#/b/${b.id}`} className="block min-w-0">
                      <span className="block text-[14px] font-medium truncate">{b.name}</span>
                      <span className="flex items-center gap-1.5 mt-1" style={{ color: 'var(--text-faint)' }}>
                        {[...new Set(of(b).map(a => a.network))].slice(0, 6).map(n => <NetworkIcon key={n} network={n} className="w-3 h-3" />)}
                        {!b.accounts.length && <span className="text-[12px]">No accounts yet</span>}
                      </span>
                    </a>
                  </th>
                  <td>{t.followers.value == null ? '–' : count(t.followers.value)}<Delta by={t.gained} text={count(Math.abs(t.gained ?? 0))} title="In 30 days" /></td>
                  <td>{shown(t.views)}{by('views')}</td><td>{shown(t.likes)}{by('likes')}</td><td>{shown(t.posts)}{by('posts')}</td>
                  <td className="tt-x tt-x--on" onClick={e => e.stopPropagation()}>
                    {sure === b.id
                      ? <span className="flex gap-1.5"><Button size="sm" variant="secondary" onClick={() => onDelete(b.id)}>Delete</Button><Button size="sm" variant="text" onClick={() => setSure(null)}>Keep</Button></span>
                      : <button type="button" className="icon-btn" aria-label={`Delete ${b.name}`} title="Delete" onClick={() => setSure(b.id)}><Close className="w-4 h-4" /></button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      </div>
    </Page>
  );
}
