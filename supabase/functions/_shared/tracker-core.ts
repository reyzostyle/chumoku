// The tracker with no network in it: which platforms there are, how a pasted
// link is read, and how every column is worked out. The edge function, the MCP
// server and the page all import this file, so a number has one definition.

// ── Networks ─────────────────────────────────────────────────────────────────
// `link` is the profile address with the handle as {h}. `bare` says whether a
// typed @name is enough; Spotify only knows artists by id, so it needs a link.
// `views` is whether the platform shows view counts at all.
export const NETWORKS = {
  youtube:     { name: 'YouTube',      link: 'youtube.com/@{h}',            bare: true,  views: true },
  tiktok:      { name: 'TikTok',       link: 'tiktok.com/@{h}',             bare: true,  views: true },
  instagram:   { name: 'Instagram',    link: 'instagram.com/{h}',           bare: true,  views: true },
  x:           { name: 'X',            link: 'x.com/{h}',                   bare: true,  views: true },
  threads:     { name: 'Threads',      link: 'threads.com/@{h}',            bare: true,  views: false },
  facebook:    { name: 'Facebook',     link: 'facebook.com/{h}',            bare: true,  views: true },
  linkedin:    { name: 'LinkedIn',     link: 'linkedin.com/{h}',            bare: true,  views: false },
  twitch:      { name: 'Twitch',       link: 'twitch.tv/{h}',               bare: true,  views: true },
  telegram:    { name: 'Telegram',     link: 't.me/{h}',                    bare: true,  views: true },
  reddit:      { name: 'Reddit',       link: 'reddit.com/{h}',              bare: true,  views: false },
  bluesky:     { name: 'Bluesky',      link: 'bsky.app/profile/{h}',        bare: true,  views: false },
  pinterest:   { name: 'Pinterest',    link: 'pinterest.com/{h}',           bare: true,  views: false },
  snapchat:    { name: 'Snapchat',     link: 'snapchat.com/add/{h}',        bare: true,  views: false },
  spotify:     { name: 'Spotify',      link: 'open.spotify.com/artist/{h}', bare: false, views: false },
  soundcloud:  { name: 'SoundCloud',   link: 'soundcloud.com/{h}',          bare: true,  views: false },
  github:      { name: 'GitHub',       link: 'github.com/{h}',              bare: true,  views: false },
  truthsocial: { name: 'Truth Social', link: 'truthsocial.com/@{h}',        bare: true,  views: false },
} as const;
export type Network = keyof typeof NETWORKS;
export const NETWORK_IDS = Object.keys(NETWORKS) as Network[];

export const profileUrl = (network: Network, handle: string) =>
  `https://${(network === 'youtube' && /^UC[\w-]{22}$/.test(handle) ? 'youtube.com/channel/{h}' : NETWORKS[network].link).replace('{h}', handle)}`;

// How a handle is written on screen: "in/name" is LinkedIn's address, not a name.
export const shownHandle = (network: Network, handle: string) =>
  network === 'spotify' ? '' : network === 'reddit' ? handle.replace(/^user\//, 'u/')
    : network === 'linkedin' ? handle.replace(/^\w+\//, '') : `@${handle}`;

const PATHS: [Network, RegExp][] = [
  ['youtube', /youtube\.com\/(?:@|c\/|user\/|channel\/)([\w.%-]+)/i],
  ['tiktok', /tiktok\.com\/@([\w.]+)/i],
  ['instagram', /instagram\.com\/([\w.]+)/i],
  ['threads', /threads\.(?:com|net)\/@([\w.]+)/i],
  ['facebook', /facebook\.com\/profile\.php\?id=(\d+)/i],
  ['facebook', /(?:facebook|fb)\.com\/([\w.-]+)/i],
  ['linkedin', /linkedin\.com\/((?:in|company)\/[^/?#\s]+)/i],
  ['twitch', /twitch\.tv\/(\w+)/i],
  ['telegram', /(?:t|telegram)\.me\/(?:s\/)?(\w+)/i],
  ['reddit', /reddit\.com\/((?:r|u|user)\/[\w-]+)/i],
  ['bluesky', /bsky\.app\/profile\/([\w.-]+)/i],
  ['pinterest', /pinterest\.[a-z.]+\/(\w+)/i],
  ['snapchat', /snapchat\.com\/(?:add\/|@)([\w.-]+)/i],
  ['spotify', /spotify\.com\/(?:intl-\w+\/)?artist\/(\w+)/i],
  ['soundcloud', /soundcloud\.com\/([\w-]+)/i],
  ['github', /github\.com\/([\w-]+)/i],
  ['truthsocial', /truthsocial\.com\/@(\w+)/i],
  ['x', /(?:^|\/|\.)(?:x|twitter)\.com\/@?(\w{1,15})/i],
];
// Addresses on these sites that are pages, not people.
const NOT_PEOPLE = new Set(['reel', 'reels', 'p', 'tv', 'stories', 'explore', 'home', 'i', 'search', 'watch', 'shorts', 'playlist', 'hashtag', 'share', 'groups', 'pin', 'discover', 'feed', 'settings', 'login', 'joinchat']);
// Ids where the case is part of the id.
const keepCase = (network: Network, handle: string) => network === 'spotify' || (network === 'youtube' && /^UC/.test(handle));

export interface Target { network: Network; handle: string }
function target(network: Network, raw: string): Target | null {
  let handle = raw.replace(/^@/, '').replace(/[/.]+$/, '');
  if (network === 'reddit') handle = handle.replace(/^u\//i, 'user/');
  if (!handle || NOT_PEOPLE.has(handle.toLowerCase())) return null;
  return { network, handle: keepCase(network, handle) ? handle : handle.toLowerCase() };
}
export function parseLink(input: string): Target | null {
  const s = input.trim();
  for (const [network, re] of PATHS) {
    const m = s.match(re)?.[1];
    if (m) return target(network, m);
  }
  return null;
}
// A name with no site in it, once someone has said which network it is on.
export function fromName(network: Network, name: string): Target | null {
  const s = name.trim().replace(/^@/, '');
  if (!NETWORKS[network].bare || !/^[\p{L}\w./-]{1,60}$/u.test(s)) return null;
  if (network === 'linkedin' && !s.includes('/')) return target(network, `in/${s}`);
  if (network === 'reddit' && !s.includes('/')) return target(network, `user/${s}`);
  if (network === 'bluesky' && !s.includes('.')) return target(network, `${s}.bsky.social`);
  return target(network, s);
}

// ── Shapes ───────────────────────────────────────────────────────────────────
export interface Post {
  id: string;
  title: string;
  url: string;
  thumb: string | null;
  at: string;
  video: boolean;
  views: number | null;       // null where the platform shows none
  likes: number | null;
  comments: number | null;
}

export interface Window { views: number | null; likes: number | null; comments: number | null; posts: number; partial: boolean; vs?: Versus | null }
// [this time, the time before], or null when the posts do not reach that far.
export type Versus = Record<'views' | 'likes' | 'comments' | 'posts', [number | null, number | null]>;
export const PERIODS = [7, 30, 90, 180, 365] as const;
export type Period = typeof PERIODS[number];
export const periodOf = (x: unknown): Period => PERIODS.find(p => p === Number(x)) ?? 30;
// daily: day -> views and number of the posts that went up that day
// covers: how far back every post is known, null for all the way
// deep: older pages were asked for once already
export type Stats = { 7: Window; 30: Window } & { [P in 90 | 180 | 365]?: Window } & {
  usual: number | null; last: string | null; daily?: Record<string, [number, number]>; covers?: string | null; deep?: boolean;
};

// day, followers, views gained that day
export type Day = [string, number | null, number];

export interface Account {
  id: string;
  network: Network;
  handle: string;
  name: string | null;
  avatar: string | null;
  followers: number | null;
  problem: 'private' | 'not_found' | null;
  stats: Stats | null;
  synced_at: string | null;
  days: Day[];
}

export interface Board {
  id: string;
  name: string;
  columns: Column[];
  sort: Column | null;      // null: the order the rows were put in
  period: Period;
  accounts: string[];
}

export interface Exchange { id: string; q: string; a: string; created_at: string }

// What a person may use. Messages and videos are a month's, reads a day's.
// `unlimited` is sold under that word and held to these numbers, which the
// Terms print (section 6): what it costs to serve has to stay under its price.
export const PLANS = {
  free: { label: 'Free', price: 0, accounts: 3, messages: 0, videos: 0, reads: 6 },
  pro: { label: 'Pro', price: 9, accounts: 20, messages: 100, videos: 20, reads: 40 },
  unlimited: { label: 'Unlimited', price: 19, accounts: 200, messages: 300, videos: 100, reads: 200 },
} as const;
export type PlanName = keyof typeof PLANS;
// How user_tokens.plan, older than this product, spells them.
export const planOf = (stored: string | null | undefined): PlanName => (!stored || stored === 'free' ? 'free' : stored === 'agency' ? 'unlimited' : 'pro');
// beta: Pro without paying, over a link Ivan sent
export interface Plan { name: PlanName; billing: boolean; beta?: boolean; messages: number; videos: number }

// Whether opening a table reads an account again: after twelve hours, or when
// what is saved is from before numbers were compared with the period before.
export const isOld = (a: Pick<Account, 'synced_at' | 'stats'>, now = Date.now()) =>
  !a.synced_at || now - Date.parse(a.synced_at) >= 12 * 3_600_000 || (!!a.stats && (a.stats[30].vs === undefined || a.stats.covers === undefined));
// A long period reaching past the posts that were read, where asking for older
// ones has not been tried: worth one deeper read.
export const isShallow = (a: Pick<Account, 'stats'>, period: Period, now = Date.now()) =>
  period > 30 && !!a.stats?.covers && !a.stats.deep && Date.parse(a.stats.covers) > now - period * DAY;

// ── Arithmetic ───────────────────────────────────────────────────────────────
const DAY = 86_400_000;
const YOUNG = 3 * DAY;   // younger than this, a post is still collecting its views
export function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const sum = (list: (number | null)[]): number | null => {
  const known = list.filter((n): n is number => n != null);
  return known.length ? known.reduce((a, b) => a + b, 0) : list.length ? null : 0;
};

export const score = (p: Post) => p.views ?? p.likes ?? 0;
export const best = (list: Post[]): Post | null => list.reduce<Post | null>((m, p) => (score(p) > (m ? score(m) : 0) ? p : m), null);

// `covers` is how far back the posts that were read go, when the platform had
// more to give. A window reaching past it is a floor, and is shown with a plus.
export function statsOf(posts: Post[], covers: string | null, now = Date.now()): Stats {
  const window = (days: number): Window => {
    const start = now - days * DAY, reaches = (t: number) => covers == null || Date.parse(covers) <= t;
    const between = (from: number, to: number) => posts.filter(p => Date.parse(p.at) >= from && Date.parse(p.at) < to);
    const add = (list: Post[]) => ({ views: sum(list.map(p => p.views)), likes: sum(list.map(p => p.likes)), comments: sum(list.map(p => p.comments)), posts: list.length });
    const inside = posts.filter(p => Date.parse(p.at) >= start), all = add(inside);
    // Posts of the last three days are still collecting, so what they earned is
    // compared from three days ago back. How many there are needs no waiting.
    const late = now - YOUNG, a = add(between(late - days * DAY, late)), b = add(between(late - 2 * days * DAY, late - days * DAY));
    return {
      ...all, partial: !reaches(start),
      vs: reaches(late - 2 * days * DAY)
        ? { views: [a.views, b.views], likes: [a.likes, b.likes], comments: [a.comments, b.comments], posts: [all.posts, between(start - days * DAY, start).length] }
        : null,
    };
  };
  const sorted = [...posts].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  // The middle of the last ten finished posts: a post younger than three days
  // is still collecting its views.
  const done = sorted.filter(p => p.views != null && now - Date.parse(p.at) >= YOUNG).slice(0, 10).map(p => p.views!);
  const daily: Record<string, [number, number]> = {};
  for (const p of posts) {
    if (p.views == null || Date.parse(p.at) < now - 366 * DAY) continue;
    const d = p.at.slice(0, 10), [views, n] = daily[d] ?? [0, 0];
    daily[d] = [views + p.views, n + 1];
  }
  return { 7: window(7), 30: window(30), 90: window(90), 180: window(180), 365: window(365), covers, usual: done.length >= 3 ? median(done) : null, last: sorted[0]?.at ?? null, daily };
}

// Views won since the last look: the growth of every post seen both times, and
// everything a new post has. A count that fell was misread, not lost.
export function viewsGained(before: Post[], after: Post[]): number {
  const old = new Map(before.map(p => [p.id, p.views]));
  const oldest = before.reduce((m, p) => (p.at < m ? p.at : m), '9');
  return after.reduce((n, p) => {
    if (p.views == null) return n;
    if (old.has(p.id)) return n + Math.max(0, p.views - (old.get(p.id) ?? p.views));
    return p.at > oldest ? n + p.views : n;   // older than anything seen: the page only reached further back
  }, 0);
}

// ── Columns ──────────────────────────────────────────────────────────────────
// `period`: whether the number is for the board's window (7 or 30 days).
export const COLUMNS = {
  followers:  { label: 'Followers',     period: false },
  views:      { label: 'Views',         period: true },
  usual:      { label: 'Usual views',   period: false },
  likes:      { label: 'Likes',         period: true },
  comments:   { label: 'Comments',      period: true },
  posts:      { label: 'Posts',         period: true },
  last:       { label: 'Last post',     period: false },
} as const;
export type Column = keyof typeof COLUMNS;
export const COLUMN_IDS = Object.keys(COLUMNS) as Column[];
export const DEFAULT_COLUMNS: Column[] = ['followers', 'views', 'likes', 'last'];
export const cleanColumns = (list: unknown): Column[] => {
  const ok = Array.isArray(list) ? [...new Set(list)].filter((c): c is Column => COLUMN_IDS.includes(c as Column)) : [];
  return ok.length ? ok : DEFAULT_COLUMNS;
};

const within = (a: Account, period: Period, now: number) => {
  const start = new Date(now - period * DAY).toISOString().slice(0, 10);
  return a.days.filter(d => d[0] >= start);
};

// Followers won inside the window, and the day that counts from. null until
// there are two days to compare.
export function gain(a: Account, period: Period, now = Date.now()): { value: number; since: string } | null {
  const days = within(a, period, now).filter(d => d[1] != null);
  return days.length < 2 ? null : { value: days[days.length - 1][1]! - days[0][1]!, since: days[0][0] };
}

// The number behind a cell. null is "the platform does not say".
export function cell(a: Account, column: Column, period: Period): { value: number | null; partial?: boolean } {
  if (column === 'followers') return { value: a.followers };
  const s = a.stats;
  if (!s) return { value: null };
  if (column === 'usual') return { value: s.usual };
  if (column === 'last') return { value: s.last ? Date.parse(s.last) : null };
  return { value: s[period]?.[column] ?? null, partial: s[period]?.partial };
}

// Several accounts as one: the numbers on top of a table.
export function totals(list: Account[], period: Period) {
  const add = (column: Column) => {
    const known = list.map(a => cell(a, column, period)).filter(x => x.value != null);
    return { value: known.length ? known.reduce((n, x) => n + x.value!, 0) : null, partial: known.some(x => x.partial) };
  };
  const gains = list.map(a => gain(a, period)).filter(g => g != null);
  return {
    followers: add('followers'), views: add('views'), likes: add('likes'), posts: add('posts'),
    gained: gains.length ? gains.reduce((n, g) => n + g!.value, 0) : null,
    since: gains.map(g => g!.since).sort()[0] ?? null,
  };
}
// How much a number moved against the same length of time before: 0.25 is a
// quarter more. Only the accounts whose posts reach back that far count, on both
// sides. null when there is nothing to compare with.
export function change(list: Account[], column: keyof Versus, period: Period): number | null {
  let now = 0, was = 0;
  for (const a of list) {
    const [n, b] = a.stats?.[period]?.vs?.[column] ?? [null, null];
    if (n == null || b == null) continue;
    now += n; was += b;
  }
  // Nothing finished collecting yet is not a fall to nothing.
  const by = was && now ? now / was - 1 : 0;
  return Math.abs(by) < 0.005 ? null : by;
}
export const changeText = (by: number | null) => (by == null ? '' : by >= 9 ? `${Math.round(by + 1)}x` : `${Math.round(Math.abs(by) * 100)}%`);
// The period in equal steps, all accounts together: days up to a month, then
// weeks, then fortnights, the last one ending today. Null when there is nothing
// to draw. `trim` leaves out the empty start, before the first known post.
export interface Step { day: string; views: number; posts: number }
export const stepOf = (period: Period) => (period <= 30 ? 1 : period === 365 ? 14 : 7);
export function dailyViews(list: Account[], period: Period, now = Date.now(), trim = false): Step[] | null {
  const step = stepOf(period), steps = Math.ceil(period / step);
  const date = (back: number) => new Date(now - back * DAY).toISOString().slice(0, 10);
  const out: Step[] = Array.from({ length: steps }, (_, i) => {
    const s: Step = { day: date((steps - i) * step - 1), views: 0, posts: 0 };
    for (let d = 0; d < step; d++) for (const a of list) { const x = a.stats?.daily?.[date((steps - i) * step - 1 - d)]; if (x) { s.views += x[0]; s.posts += x[1]; } }
    return s;
  });
  const from = out.findIndex(s => s.posts);
  if (!out.some(s => s.views)) return null;
  return trim && period > 30 ? out.slice(Math.max(0, Math.min(from - 1, steps - 4))) : out;
}
// Under ten thousand every one of them counts, so the number is whole.
export const count = (n: number) => (Math.abs(n) < 10_000 ? Math.round(n).toLocaleString('en-US') : shortNumber(n));
export const shown = (x: { value: number | null; partial?: boolean }) => (x.value == null ? '–' : `${count(x.value)}${x.partial ? '+' : ''}`);
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${count(Math.abs(n))}`;

// ── Milestones ───────────────────────────────────────────────────────────────
export interface TrackerEvent {
  id: string; account_id: string; kind: 'followers' | 'views' | 'hit'; n: number;
  post: Pick<Post, 'title' | 'url' | 'views'> | null; fresh: boolean; at: string;
}
// 100, 250, 500, 1K, 2.5K ... the highest one a number has passed.
export function mark(n: number, from = 100): number | null {
  let found: number | null = null;
  for (let ten = 100; ten <= n; ten *= 10) for (const m of [1, 2.5, 5]) if (ten * m <= n && ten * m >= from) found = ten * m;
  return found;
}

// What a reading gives rise to. Anything already recorded is dropped by its key.
export function eventsOf(followers: number | null, posts: Post[], usual: number | null, now = Date.now()) {
  const out: { key: string; kind: TrackerEvent['kind']; n: number; post: TrackerEvent['post'] }[] = [];
  const brief = (p: Post) => ({ title: p.title.slice(0, 120), url: p.url, views: p.views });
  const f = followers != null ? mark(followers) : null;
  if (f) out.push({ key: `followers:${f}`, kind: 'followers', n: f, post: null });
  const top = best(posts.filter(p => p.views != null));
  const v = top ? mark(top.views!, 1000) : null;
  if (v) out.push({ key: `views:${v}`, kind: 'views', n: v, post: brief(top!) });
  if (usual != null && usual >= 100) {
    for (const p of posts) {
      if (p.views != null && p.views >= 3 * usual && now - Date.parse(p.at) < 7 * DAY) out.push({ key: `hit:${p.id}`, kind: 'hit', n: Math.floor(p.views / usual), post: brief(p) });
    }
  }
  return out;
}

export function shortNumber(n: number): string {
  const a = Math.abs(n);
  const cut = (x: number) => (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(1).replace(/\.0$/, ''));
  return a >= 999_950_000 ? `${cut(n / 1e9)}B` : a >= 999_950 ? `${cut(n / 1e6)}M` : a >= 1000 ? `${cut(n / 1e3)}K` : String(Math.round(n));
}
export function ago(ms: number, now = Date.now()): string {
  const h = (now - ms) / 3_600_000;
  if (h < 1) return 'just now';
  if (h < 24) return `${Math.floor(h)}h ago`;
  if (h < 24 * 60) return `${Math.floor(h / 24)}d ago`;
  return `${Math.floor(h / 24 / 30)}mo ago`;
}
export function cellText(a: Account, column: Column, period: Period, now = Date.now()): string {
  const c = cell(a, column, period);
  return column === 'last' && c.value != null ? ago(c.value, now) : shown(c);
}

export function sortAccounts(list: Account[], board: Pick<Board, 'sort' | 'period'>): Account[] {
  if (!board.sort) return list;
  const v = (a: Account) => cell(a, board.sort!, board.period).value ?? -Infinity;
  return [...list].sort((a, b) => v(b) - v(a));
}
