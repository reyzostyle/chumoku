import { useState } from 'react';
import { count, dailyViews, shown, signed, totals, type Account, type Period } from '../lib/tracker';

const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// What all of it adds up to: three numbers, and the views by the day the posts
// went up, which is there from the first reading on.
export function Summary({ accounts, period }: { accounts: Account[]; period: Period }) {
  const t = totals(accounts, period);
  const days = dailyViews(accounts, period);
  return (
    <section className="plate summary">
      <dl className="stats">
        <div><dt>Followers</dt><dd>{shown(t.followers)}{!!t.gained && <span className="tt-gain" data-up={t.gained > 0}>{signed(t.gained)}</span>}</dd></div>
        <div><dt>Views</dt><dd>{shown(t.views)}</dd></div>
        <div><dt>Posts</dt><dd>{shown(t.posts)}</dd></div>
      </dl>
      {days && <Bars days={days} />}
    </section>
  );
}

function Bars({ days }: { days: { day: string; views: number; posts: number }[] }) {
  const [on, setOn] = useState<number | null>(null);
  const most = Math.max(...days.map(d => d.views));
  const at = on != null ? days[on] : null;
  return (
    <div className="bars">
      <p className="bars-say" aria-live="polite">{at ? <><b>{count(at.views)} views</b> from {at.posts === 1 ? '1 post' : `${at.posts} posts`} on {day(at.day)}</> : 'Views by posting day'}</p>
      <div className="bars-plot" onPointerLeave={() => setOn(null)}>
        {days.map((d, i) => (
          <button
            key={d.day} type="button" tabIndex={d.views ? 0 : -1} data-on={on === i} data-dim={on != null && on !== i} aria-label={`${day(d.day)}: ${d.views.toLocaleString('en-US')} views`}
            onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}
          ><i style={{ height: d.views ? `max(3px, ${(d.views / most) * 100}%)` : 0 }} /></button>
        ))}
      </div>
      <div className="bars-axis"><span>{day(days[0].day)}</span><span>Today</span></div>
    </div>
  );
}
