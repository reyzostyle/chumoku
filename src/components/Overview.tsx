import { count, shown, signed, totals, type Account, type Board } from '../lib/tracker';
import { NetworkIcon } from './NetworkIcon';
import { Page } from './Page';
import { Summary } from './Summary';
import { TableTitle } from './TableTitle';

// Several tables side by side: one row each, for whoever runs several projects.
export function Overview({ boards, accounts, onNew }: { boards: Board[]; accounts: Account[]; onNew: () => void }) {
  const of = (b: Board) => b.accounts.map(id => accounts.find(a => a.id === id)).filter((a): a is Account => !!a);
  const all = accounts.filter(a => boards.some(b => b.accounts.includes(a.id)));
  return (
    <Page>
      <header className="mb-6 sm:mb-8"><TableTitle boards={boards} board={null} onNew={onNew} /></header>
      <Summary accounts={all} period={30} />
      <div className="plate overflow-x-auto">
        <table className="tt">
          <thead><tr><th scope="col"><span className="sr-only">Table</span></th>{['Followers', 'Views', 'Likes', 'Posts'].map(h => <th key={h} scope="col"><span className="text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>{h}</span></th>)}</tr></thead>
          <tbody>
            {boards.map(b => {
              const t = totals(of(b), 30);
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
                  <td>{t.followers.value == null ? '–' : count(t.followers.value)}{!!t.gained && <span className="tt-gain" data-up={t.gained > 0}>{signed(t.gained)}</span>}</td>
                  <td>{shown(t.views)}</td><td>{shown(t.likes)}</td><td>{shown(t.posts)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
