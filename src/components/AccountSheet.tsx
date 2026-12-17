import { useEffect, useMemo, useState } from 'react';
import { ArrowRightUpOutlineIcon as Out, ChatRoundLineOutlineIcon as Why, CloseCircleOutlineIcon as Close } from '@solar-icons/react';
import { NETWORKS, ago, picture, count, shownHandle, tracker, type Account, type Board, type Post } from '../lib/tracker';
import { Avatar, openProfile } from './BoardView';
import { NetworkIcon } from './NetworkIcon';
import { Button, Seg, Skeleton } from './Page';
import { PhoneFacts, PhoneRemove } from './PhoneList';

// One account up close: how its followers moved and every post that was read,
// each against what this account usually gets.
export function AccountSheet({ account: a, board, onClose, onWhy, onRemove }: {
  account: Account; board: Board; onRemove: () => void; onClose: () => void; onWhy: (post: Post) => void;
}) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<'new' | 'top'>('new');
  useEffect(() => {
    let on = true;
    tracker<Post[]>('posts', { account: a.id }, 'Could not load the posts.').then(p => on && setPosts(p)).catch(e => on && setError(e.message));
    return () => { on = false; };
  }, [a.id, a.synced_at]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const list = useMemo(() => {
    const score = (p: Post) => p.views ?? p.likes ?? 0;
    return sort === 'new' ? posts : posts && [...posts].sort((x, y) => score(y) - score(x));
  }, [posts, sort]);

  return (
    <div className="sheet-back animate-fade-in" onClick={onClose}>
      <aside className="side" role="dialog" aria-modal="true" aria-label={a.name ?? a.handle} onClick={e => e.stopPropagation()}>
        <header className="flex items-center gap-3 mb-6">
          <Avatar account={a} size={48} />
          <div className="min-w-0 flex-1">
            <p className="t-heading truncate">{a.name || shownHandle(a.network, a.handle)}</p>
            <p className="text-[13px] truncate" style={{ color: 'var(--text-muted)' }}>
              {[shownHandle(a.network, a.handle) || NETWORKS[a.network].name, a.followers != null && `${count(a.followers)} followers`].filter(Boolean).join(' · ')}
            </p>
          </div>
          <a className="icon-btn" href={openProfile(a)} target="_blank" rel="noopener noreferrer" aria-label={`Open on ${NETWORKS[a.network].name}`} title={`Open on ${NETWORKS[a.network].name}`}><Out className="w-4 h-4" /></a>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Close className="w-5 h-5" /></button>
        </header>

        <PhoneFacts account={a} board={board} />
        <Followers account={a} />

        {list && list.length > 0 && (
          <div className="flex items-center justify-between mb-2">
            <p className="label-mono">Posts</p>
            <Seg options={[{ id: 'new', label: 'New' }, { id: 'top', label: 'Top' }]} value={sort} onChange={setSort} />
          </div>
        )}
        {error ? <p className="text-[14px]" style={{ color: 'var(--text-muted)' }}>{error}</p>
          : !list ? <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
          : !list.length ? <p className="text-[14px]" style={{ color: 'var(--text-muted)' }}>{a.problem === 'private' ? 'This account is private, so its posts are not visible.' : 'No posts to show.'}</p>
          : list.map(p => <PostRow key={p.id} post={p} account={a} onWhy={onWhy} />)}
        <PhoneRemove onRemove={onRemove} />
      </aside>
    </div>
  );
}

function PostRow({ post: p, account: a, onWhy }: { post: Post; account: Account; onWhy: (p: Post) => void }) {
  const [broken, setBroken] = useState(false);
  const usual = a.stats?.usual;
  const times = usual && p.views != null ? p.views / usual : null;
  return (
    <div className="post">
      <a href={p.url || openProfile(a)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 min-w-0 flex-1">
        <span className="post-pic">
          {p.thumb && !broken ? <img src={picture(p.thumb, 44, 60)} alt="" loading="lazy" onError={() => setBroken(true)} /> : <NetworkIcon network={a.network} className="w-3.5 h-3.5" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-[14px] leading-snug line-clamp-2" style={{ color: 'var(--text)' }}>{p.title || 'Untitled'}</span>
          <span className="block text-[12px] mt-1 tabular-nums truncate" style={{ color: 'var(--text-faint)' }}>
            {[ago(Date.parse(p.at)), p.views != null && p.likes != null && `${count(p.likes)} likes`, p.comments != null && `${count(p.comments)} comments`].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="text-right tabular-nums flex-shrink-0">
          <span className="block text-[14px] font-medium">{p.views != null ? count(p.views) : p.likes != null ? `${count(p.likes)}` : '–'}</span>
          <span className="block text-[12px]" style={{ color: times != null && times >= 1.5 ? 'var(--process)' : 'var(--text-faint)' }}>
            {times != null ? `${times >= 10 ? Math.round(times) : times.toFixed(1).replace(/\.0$/, '')}x` : p.views == null && p.likes != null ? 'likes' : ''}
          </span>
        </span>
      </a>
      <span className="post-act">
        <button type="button" className="icon-btn" onClick={() => onWhy(p)} aria-label="Ask why it did this" title="Ask why it did this"><Why className="w-4 h-4" /></button>
      </span>
    </div>
  );
}

// A line only once there are three days to draw: before that it would be a
// picture of nothing.
function Followers({ account: a }: { account: Account }) {
  const days = a.days.filter(d => d[1] != null) as [string, number, number][];
  if (days.length < 3) return null;
  const W = 400, H = 72;
  const lo = Math.min(...days.map(d => d[1])), hi = Math.max(...days.map(d => d[1]));
  const t0 = Date.parse(days[0][0]), t1 = Date.parse(days[days.length - 1][0]);
  const x = (d: string) => ((Date.parse(d) - t0) / (t1 - t0)) * W;
  const y = (n: number) => (hi === lo ? H / 2 : H - 4 - ((n - lo) / (hi - lo)) * (H - 8));
  const gained = days[days.length - 1][1] - days[0][1];
  const date = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return (
    <div className="mb-8">
      <p className="text-[13px] mb-3" style={{ color: 'var(--text-muted)' }}>
        <span className="tabular-nums" style={{ color: gained > 0 ? 'var(--process)' : 'var(--text)' }}>{gained > 0 ? '+' : gained < 0 ? '−' : ''}{count(Math.abs(gained))}</span> followers since {date(days[0][0])}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-[72px]" role="img" aria-label={`Followers went from ${days[0][1]} to ${days[days.length - 1][1]}`}>
        <path d={days.map((d, i) => `${i ? 'L' : 'M'}${x(d[0]).toFixed(1)} ${y(d[1]).toFixed(1)}`).join('')} fill="none" stroke="var(--text)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function Confirm({ text, yes, no = 'Cancel', onYes, onNo }: { text: string; yes: string; no?: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-[14px] w-full" style={{ color: 'var(--text)' }}>{text}</p>
      <Button size="sm" variant="primary" onClick={onYes}>{yes}</Button>
      <Button size="sm" variant="ghost" onClick={onNo}>{no}</Button>
    </div>
  );
}
