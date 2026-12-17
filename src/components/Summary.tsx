import { useState } from 'react';
import { change, changeText, count, dailyViews, shown, totals, type Account, type Period } from '../lib/tracker';
import { Delta } from './Delta';

const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const before = (period: Period) => `Against the ${period} days before`;

// What all of it adds up to: three numbers, and the views by the day the posts
// went up, which is there from the first reading on.
export function Summary({ accounts, period }: { accounts: Account[]; period: Period }) {
  const t = totals(accounts, period), views = change(accounts, 'views', period), posts = change(accounts, 'posts', period);
  const days = dailyViews(accounts, period);
  return (
    <section className="plate summary">
      <dl className="stats">
        <div><dt>Followers</dt><dd>{shown(t.followers)}<Delta by={t.gained} text={count(Math.abs(t.gained ?? 0))} title={`In ${period} days`} /></dd></div>
        <div><dt>Views</dt><dd>{shown(t.views)}<Delta by={views} text={changeText(views)} title={before(period)} /></dd></div>
        <div><dt>Posts</dt><dd>{shown(t.posts)}<Delta by={posts} text={changeText(posts)} title={before(period)} /></dd></div>
      </dl>
      {days && <Bars days={days} up={views == null ? null : views >= 0} />}
    </section>
  );
}

function Bars({ days, up }: { days: { day: string; views: number; posts: number }[]; up: boolean | null }) {
  const [on, setOn] = useState<number | null>(null);
  const most = Math.max(...days.map(d => d.views));
  const at = on != null ? days[on] : null;
  return (
    <div className="bars" data-up={up ?? undefined}>
      <p className="bars-say" aria-live="polite">{at ? <><b>{count(at.views)} views</b> from {at.posts === 1 ? '1 post' : `${at.posts} posts`} on {day(at.day)}</> : 'Views by posting day'}</p>
      <div className="bars-plot" onPointerLeave={() => setOn(null)}>
        {days.map((d, i) => (
          <button
            key={d.day} type="button" tabIndex={d.views ? 0 : -1} data-on={on === i} data-dim={on != null && on !== i} aria-label={`${day(d.day)}: ${d.views.toLocaleString('en-US')} views`}
            onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}
          ><i style={{ height: d.views ? `max(3px, ${(d.views / most) * 100}%)` : 0, animationDelay: `${i * 12}ms` }} /></button>
        ))}
      </div>
      <div className="bars-axis"><span>{day(days[0].day)}</span><span>Today</span></div>
    </div>
  );
}

// The same chart at the size of a row.
export function Spark({ account, period, now }: { account: Account; period: Period; now?: number }) {
  const days = dailyViews([account], period, now);
  if (!days) return null;
  const by = change([account], 'views', period), most = Math.max(...days.map(d => d.views)), step = 84 / days.length;
  return (
    <svg className="spark" viewBox="0 0 84 26" width="84" height="26" data-up={by == null ? undefined : by >= 0} aria-hidden="true">
      {days.map((d, i) => { const h = d.views ? Math.max(1.5, (d.views / most) * 26) : 0.75; return <rect key={d.day} x={i * step} y={26 - h} width={Math.max(1.5, Math.min(6, step - 1))} height={h} rx={0.75} data-none={!d.views || undefined} />; })}
    </svg>
  );
}
