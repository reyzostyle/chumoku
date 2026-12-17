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

export interface Window { views: number | null; likes: number | null; comments: number | null; posts: number; best: number | null; partial: boolean }
export interface Stats { 7: Window; 30: Window; usual: number | null; last: string | null }
export type Period = 7 | 30;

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

export interface Note { id: string; text: string; url: string | null; created_at: string; updated_at: string }

// ── Arithmetic ───────────────────────────────────────────────────────────────
const DAY = 86_400_000;
export function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const sum = (list: (number | null)[]): number | null => {
  const known = list.filter((n): n is number => n != null);
  return known.length ? known.reduce((a, b) => a + b, 0) : list.length ? null : 0;
};

// `covers` is how far back the posts that were read go, when the platform had
// more to give. A window reaching past it is a floor, and is shown with a plus.
export function statsOf(posts: Post[], covers: string | null, now = Date.now()): Stats {
  const window = (days: number): Window => {
    const start = now - days * DAY;
    const inside = posts.filter(p => Date.parse(p.at) >= start);
    const views = inside.map(p => p.views).filter((n): n is number => n != null);
    return {
      views: sum(inside.map(p => p.views)), likes: sum(inside.map(p => p.likes)), comments: sum(inside.map(p => p.comments)),
      posts: inside.length, best: views.length ? Math.max(...views) : null,
      partial: covers != null && Date.parse(covers) > start,
    };
  };
  const sorted = [...posts].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  // The middle of the last ten finished posts: a post younger than three days
  // is still collecting its views.
  const done = sorted.filter(p => p.views != null && now - Date.parse(p.at) >= 3 * DAY).slice(0, 10).map(p => p.views!);
  return { 7: window(7), 30: window(30), usual: done.length >= 3 ? median(done) : null, last: sorted[0]?.at ?? null };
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
  gained:     { label: 'New followers', period: true },
  views:      { label: 'Views',         period: true },
  gainedViews:{ label: 'New views',     period: true },
  usual:      { label: 'Usual views',   period: false },
  best:       { label: 'Best post',     period: true },
  likes:      { label: 'Likes',         period: true },
  comments:   { label: 'Comments',      period: true },
  engagement: { label: 'Engagement',    period: true },
  posts:      { label: 'Posts',         period: true },
  last:       { label: 'Last post',     period: false },
} as const;
export type Column = keyof typeof COLUMNS;
export const COLUMN_IDS = Object.keys(COLUMNS) as Column[];
export const DEFAULT_COLUMNS: Column[] = ['followers', 'views', 'usual', 'likes', 'last'];
export const cleanColumns = (list: unknown): Column[] => {
  const ok = Array.isArray(list) ? [...new Set(list)].filter((c): c is Column => COLUMN_IDS.includes(c as Column)) : [];
  return ok.length ? ok : DEFAULT_COLUMNS;
};

const within = (a: Account, period: Period, now: number) => {
  const start = new Date(now - period * DAY).toISOString().slice(0, 10);
  return a.days.filter(d => d[0] >= start);
};

// The number behind a cell, and the day it counts from where that is not the
// whole window yet. null is "the platform does not say" or "too early".
export function cell(a: Account, column: Column, period: Period, now = Date.now()): { value: number | null; partial?: boolean; since?: string } {
  if (column === 'followers') return { value: a.followers };
  if (column === 'gained' || column === 'gainedViews') {
    const days = within(a, period, now).filter(d => column === 'gainedViews' || d[1] != null);
    if (days.length < 2) return { value: null };
    return column === 'gained'
      ? { value: days[days.length - 1][1]! - days[0][1]!, since: days[0][0] }
      : { value: NETWORKS[a.network].views ? days.slice(1).reduce((n, d) => n + d[2], 0) : null, since: days[0][0] };
  }
  const s = a.stats;
  if (!s) return { value: null };
  if (column === 'usual') return { value: s.usual };
  if (column === 'last') return { value: s.last ? Date.parse(s.last) : null };
  const w = s[period];
  if (column === 'engagement') return { value: w.views ? ((w.likes ?? 0) + (w.comments ?? 0)) / w.views : null };
  return { value: w[column], partial: w.partial && column !== 'best' };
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
  const { value, partial } = cell(a, column, period, now);
  if (value == null) return '–';
  if (column === 'last') return ago(value, now);
  if (column === 'engagement') return `${(value * 100).toFixed(1).replace(/\.0$/, '')}%`;
  if (column === 'gained') return `${value > 0 ? '+' : value < 0 ? '−' : ''}${shortNumber(Math.abs(value))}`;
  return `${column === 'gainedViews' && value > 0 ? '+' : ''}${shortNumber(value)}${partial ? '+' : ''}`;
}

export function sortAccounts(list: Account[], board: Pick<Board, 'sort' | 'period'>): Account[] {
  if (!board.sort) return list;
  const v = (a: Account) => cell(a, board.sort!, board.period).value ?? -Infinity;
  return [...list].sort((a, b) => v(b) - v(a));
}
