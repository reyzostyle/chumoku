import { useId, useState } from 'react';
import { change, changeText, count, dailyViews, shown, stepOf, totals, type Account, type Period, type Step } from '../lib/tracker';
import { Delta } from './Delta';

const write = (d: string, how: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00`).toLocaleDateString('en-US', how);
const day = (d: string) => write(d, { month: 'short', day: 'numeric' });
const SPAN: Record<Period, string> = { 7: '7 days', 30: '30 days', 90: '3 months', 180: '6 months', 365: 'year' };
export const before = (period: Period) => `Against the ${SPAN[period]} before`;

// A curve through every point that never swings past one, so a quiet day stays
// on the floor (Fritsch and Carlson's monotone cubic).
function curve(p: [number, number][]): string {
  const n = p.length, slope = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? slope[0] : i === n - 1 ? slope[n - 2] : slope[i - 1] * slope[i] <= 0 ? 0 : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])));
  return p.reduce((d, [x, y], i) => {
    if (!i) return `M${x.toFixed(2)} ${y.toFixed(2)}`;
    const [a, b] = p[i - 1], h = (x - a) / 3;
    return `${d}C${(a + h).toFixed(2)} ${(b + m[i - 1] * h).toFixed(2)} ${(x - h).toFixed(2)} ${(y - m[i] * h).toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`;
  }, '');
}

// What all of it adds up to: three numbers, and the views by the day the posts
// went up, which is there from the first reading on.
export function Summary({ accounts, period }: { accounts: Account[]; period: Period }) {
  const t = totals(accounts, period), views = change(accounts, 'views', period), posts = change(accounts, 'posts', period);
  const days = dailyViews(accounts, period, undefined, true);
  return (
    <section className="summary">
      <dl className="stats">
        <div><dt>Followers</dt><dd>{shown(t.followers)}<Delta by={t.gained} text={count(Math.abs(t.gained ?? 0))} title={t.since ? `Since ${day(t.since)}` : undefined} /></dd></div>
        <div><dt>Views</dt><dd>{shown(t.views)}<Delta by={views} text={changeText(views)} title={before(period)} /></dd></div>
        <div><dt>Posts</dt><dd>{shown(t.posts)}<Delta by={posts} text={changeText(posts)} title={before(period)} /></dd></div>
      </dl>
      {days && <Line days={days} period={period} up={views == null ? null : views >= 0} />}
    </section>
  );
}

// Views by the day the posts went up: a line, or columns for a week, where seven
// points make a poor line. Pointing at it, or the arrow
// keys, read a day.
function Line({ days, period, up }: { days: Step[]; period: Period; up: boolean | null }) {
  const [on, setOn] = useState<number | null>(null);
  const id = useId();
  const last = days.length - 1, most = Math.max(...days.map(d => d.views));
  const x = (i: number) => (i / last) * 100, y = (i: number) => 100 - (days[i].views / most) * 94;
  const path = curve(days.map((_, i) => [x(i), y(i)]));
  // A step longer than a day is named by its first and last day.
  const span = (d: string) => (period <= 30 ? day(d) : `${day(d)} to ${day(new Date(Date.parse(d) + (stepOf(period) - 1) * 86_400_000).toISOString().slice(0, 10))}`);
  const at = on != null ? days[on] : null;
  const say = (d: typeof days[number]) => (d.posts ? `${count(d.views)} views from ${d.posts === 1 ? '1 post' : `${d.posts} posts`}` : 'No posts');
  const point = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = (e.clientX - box.left) / box.width;
    setOn(Math.max(0, Math.min(last, period === 7 ? Math.floor(part * days.length) : Math.round(part * last))));
  };
  return (
    <div className="line" data-up={up ?? undefined}>
      <p className="line-say" aria-live="polite">{at ? <><b>{say(at)}</b>, {span(at.day)}</> : 'Views by posting day'}</p>
      <div
        className="line-plot" role="slider" tabIndex={0} aria-label="Views by posting day" aria-valuemin={0} aria-valuemax={last} aria-valuenow={on ?? last} aria-valuetext={`${span(days[on ?? last].day)}: ${say(days[on ?? last])}`}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setOn(null)} onBlur={() => setOn(null)}
        onKeyDown={e => { const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (by) { e.preventDefault(); setOn(Math.max(0, Math.min(last, (on ?? last) + by))); } }}
      >
        {period === 7 ? <div className="line-bars" aria-hidden="true">{days.map((d, i) => <span key={d.day} data-on={on == null || on === i} style={{ height: d.views ? `max(6px, ${(d.views / most) * 100}%)` : 2 }} />)}</div> : <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.22" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          <path d={`${path}L100 100L0 100Z`} fill={`url(#${id})`} />
          <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>}
        {on != null && period !== 7 && <><i style={{ left: `${x(on)}%` }} /><b style={{ left: `${x(on)}%`, top: `${y(on)}%` }} /></>}
      </div>
      {period === 7
        ? <div className="line-axis line-axis--week">{days.map((d, i) => <span key={d.day}>{i === last ? 'Today' : write(d.day, { weekday: 'short' })}</span>)}</div>
        : <div className="line-axis"><span>{period === 365 ? write(days[0].day, { month: 'short', year: 'numeric' }) : day(days[0].day)}</span><span>Today</span></div>}
    </div>
  );
}

// The same chart at the size of a row.
export function Spark({ account, period, now }: { account: Account; period: Period; now?: number }) {
  const days = dailyViews([account], period, now);
  if (!days) return null;
  const by = change([account], 'views', period), most = Math.max(...days.map(d => d.views)), step = 82 / (days.length - 1);
  return (
    <svg className="spark" viewBox="0 0 84 26" width="84" height="26" data-up={by == null ? undefined : by >= 0} aria-hidden="true">
      <polyline points={days.map((d, i) => `${(1 + i * step).toFixed(1)},${(25 - (d.views / most) * 23).toFixed(1)}`).join(' ')} />
    </svg>
  );
}
