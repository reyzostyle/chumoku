// The tracker's arithmetic, with no network in it: shared by the edge function
// that fills the tables, the prompt that reads them and the page that draws
// them, so a number can never be worked out two ways.

export type Network = 'youtube' | 'tiktok' | 'instagram' | 'x';
export const NETWORKS: Network[] = ['youtube', 'tiktok', 'instagram', 'x'];
export const NETWORK_NAMES: Record<Network, string> = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram', x: 'X' };

// What was seen when the model watched it (see watchPost in tracker.ts).
export interface Watched {
  hook: string;
  first_second: string;
  about: string;
  format: string;
  face: boolean;
}

export interface Account {
  id: string;
  network: Network;
  handle: string;
  brand: string;       // whose account it is: one person can run several
  name: string | null;
  avatar: string | null;
  followers: number | null;
  problem: 'private' | 'not_found' | null;
  synced_at: string | null;
}

export interface Post {
  account_id: string;
  post_id: string;
  network: Network;
  kind: 'short' | 'video' | 'photo' | 'text';
  title: string;
  url: string;
  thumb: string | null;
  duration: number | null;
  published_at: string;
  views: number | null;       // null where the platform shows none (photos on Instagram)
  likes: number | null;
  comments: number | null;
  history: [string, number][]; // when the views were read, and what they were
  watched: Watched | null;
}

export interface Day { account_id: string; day: string; followers: number | null; views: number }

const DAY = 86_400_000;
const FRESH_DAYS = 3;       // a younger post has not finished performing
const MIN_FOR_USUAL = 5;
const HISTORY_POINTS = 90;

export const ageDays = (p: { published_at: string }, now = Date.now()) => (now - Date.parse(p.published_at)) / DAY;

export function median(nums: number[]): number {
  const s = [...nums].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// What an account usually gets. Shorts and long videos live in different feeds,
// so each kind has its own usual (X mixes everything into one); too few
// finished posts means there is none.
const usualKey = (p: Post) => `${p.account_id}:${p.network === 'x' ? 'post' : p.kind}`;
export function usuals(posts: Post[], now = Date.now()): Map<string, number> {
  const by = new Map<string, number[]>();
  for (const p of posts) {
    if (p.views == null || ageDays(p, now) < FRESH_DAYS) continue;
    by.set(usualKey(p), [...(by.get(usualKey(p)) ?? []), p.views]);
  }
  const out = new Map<string, number>();
  for (const [k, v] of by) if (v.length >= MIN_FOR_USUAL) out.set(k, Math.max(1, median(v)));
  return out;
}
export const timesUsual = (p: Post, usual: Map<string, number>): number | null => {
  const u = usual.get(usualKey(p));
  return u && p.views != null ? p.views / u : null;
};

// ── One video, every place it was posted ─────────────────────────────────────
export interface Piece {
  key: string;
  title: string;
  thumb: string | null;
  published_at: string;
  posts: Post[];
  watched: Watched | null;
  best: number | null;       // its highest multiple of usual anywhere
}

const words = (s: string) => new Set(s.toLowerCase().replace(/#\S+|https?:\S+/g, '').match(/[\p{L}\p{N}]{3,}/gu) ?? []);
function sameWords(a: string, b: string): number {
  const x = words(a), y = words(b);
  if (!x.size || !y.size) return 0;
  let n = 0;
  for (const w of x) if (y.has(w)) n++;
  return n / Math.min(x.size, y.size);
}
export const cleanTitle = (s: string) => s.replace(/#\S+|https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();

// Nothing ties a TikTok to the same file on YouTube, so it is worked out: the
// same length to the second and posted around the same time, or the same words
// where a platform gives no length (X).
function sameVideo(a: Post, b: Post): boolean {
  const isVideo = (p: Post) => p.kind === 'short' || p.kind === 'video';
  if (a.network === b.network || !isVideo(a) || !isVideo(b)) return false;
  const gap = Math.abs(Date.parse(a.published_at) - Date.parse(b.published_at));
  if (gap > 7 * DAY) return false;
  const alike = sameWords(a.title, b.title);
  if (a.duration != null && b.duration != null) {
    if (Math.abs(Math.round(a.duration) - Math.round(b.duration)) > 1) return false;
    return gap < DAY || alike >= 0.5;
  }
  return alike >= 0.6 || gap < 20 * 60_000;
}

export function pieces(posts: Post[], now = Date.now()): Piece[] {
  const usual = usuals(posts, now);
  const sorted = [...posts].sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at));
  // Closest in time first: two 33-second videos on one evening must not swap.
  const pairs: { a: Post; b: Post; gap: number }[] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const gap = Date.parse(sorted[j].published_at) - Date.parse(sorted[i].published_at);
      if (gap > 7 * DAY) break;
      if (sameVideo(sorted[i], sorted[j])) pairs.push({ a: sorted[i], b: sorted[j], gap });
    }
  }
  pairs.sort((p, q) => p.gap - q.gap);
  const group = new Map<Post, Set<Post>>(sorted.map(p => [p, new Set([p])]));
  for (const { a, b } of pairs) {
    const ga = group.get(a)!, gb = group.get(b)!;
    if (ga === gb) continue;
    const taken = new Set([...ga].map(p => p.network));
    if ([...gb].some(p => taken.has(p.network))) continue;
    for (const p of gb) { ga.add(p); group.set(p, ga); }
  }
  return [...new Set(group.values())].map(set => {
    const list = [...set].sort((a, b) => NETWORKS.indexOf(a.network) - NETWORKS.indexOf(b.network));
    const multiples = list.map(p => timesUsual(p, usual)).filter((n): n is number => n != null);
    const watched = list.find(p => p.watched)?.watched ?? null;
    return {
      key: `${list[0].account_id}:${list[0].post_id}`,
      title: nameOf(list, watched),
      thumb: list.find(p => p.network === 'youtube' && p.thumb)?.thumb ?? list.find(p => p.thumb)?.thumb ?? null,
      published_at: list.reduce((m, p) => (p.published_at < m ? p.published_at : m), list[0].published_at),
      posts: list, watched,
      best: multiples.length ? Math.max(...multiples) : null,
    };
  }).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
}

// Captions are often only hashtags, or the date YouTube fills in by itself.
const DATE_TITLE = /^\d{1,2}\.?\s+\p{L}+\s+\d{4}$/u;
function nameOf(posts: Post[], watched: Watched | null): string {
  const real = posts.map(p => cleanTitle(p.title)).filter(t => t && !DATE_TITLE.test(t));
  return real.sort((a, b) => b.length - a.length)[0] ?? watched?.hook ?? (cleanTitle(posts[0].title) || 'Untitled');
}

// ── What to do next ──────────────────────────────────────────────────────────
export interface Move {
  kind: 'rising' | 'repost' | 'uneven';
  piece: Piece;
  post: Post;          // where it worked
  times: number | null;
  to: Network | null;  // where it is missing, or where it died
  toPost: Post | null;
}

export function moves(accounts: Account[], posts: Post[], now = Date.now()): Move[] {
  const usual = usuals(posts, now);
  const open = accounts.filter(a => !a.problem);
  const brandOf = new Map(accounts.map(a => [a.id, a.brand]));
  const out: Move[] = [];
  for (const piece of pieces(posts, now)) {
    const ranked = piece.posts
      .map(post => ({ post, times: timesUsual(post, usual) }))
      .filter((r): r is { post: Post; times: number } => r.times != null)
      .sort((a, b) => b.times - a.times);
    const top = ranked[0];
    if (!top) continue;
    if (ageDays(top.post, now) < FRESH_DAYS && top.times >= 1.5) {
      out.push({ kind: 'rising', piece, post: top.post, times: top.times, to: null, toPost: null });
      continue;
    }
    if (ageDays(top.post, now) > 45 || top.post.kind !== 'short') continue;
    // A tenth of the usual on one platform and a normal run on another: the
    // video is fine, the platform never showed it.
    const dead = ranked.find(r => r.times <= 0.1 && ageDays(r.post, now) >= FRESH_DAYS);
    if (dead && top.times >= 0.9) {
      out.push({ kind: 'uneven', piece, post: top.post, times: top.times, to: dead.post.network, toPost: dead.post });
      continue;
    }
    const missing = open.find(a => a.brand === brandOf.get(top.post.account_id) && !piece.posts.some(p => p.network === a.network));
    if (missing && top.times >= 1.5) {
      out.push({ kind: 'repost', piece, post: top.post, times: top.times, to: missing.network, toPost: null });
    }
  }
  const order = { rising: 0, repost: 1, uneven: 2 };
  return out.sort((a, b) => order[a.kind] - order[b.kind] || (b.times ?? 0) - (a.times ?? 0));
}

// ── Keeping the numbers ──────────────────────────────────────────────────────
// A new reading lands on the old row. A point is kept only when the count moved,
// and a count that fell by half was not read, it was missing from the answer.
export function mergePost(old: Pick<Post, 'history' | 'watched'> | undefined, fresh: Post, at: string): Post {
  const history = old?.history ?? [];
  const last = history[history.length - 1]?.[1] ?? null;
  const views = last != null && (fresh.views == null || fresh.views < last / 2) ? last : fresh.views;
  const next = views != null && views !== last ? [...history, [at, views] as [string, number]] : history;
  return { ...fresh, views, history: next.slice(-HISTORY_POINTS), watched: old?.watched ?? null };
}

// ── Adding an account ────────────────────────────────────────────────────────
const NOT_PEOPLE = new Set(['reel', 'reels', 'p', 'tv', 'stories', 'explore', 'home', 'i', 'search', 'watch', 'shorts', 'playlist', 'hashtag']);
export function parseLink(input: string): { network: Network; handle: string } | null {
  const s = input.trim();
  const find = (network: Network, re: RegExp) => {
    const handle = s.match(re)?.[1];
    return handle && !NOT_PEOPLE.has(handle.toLowerCase()) ? { network, handle: handle.toLowerCase() } : null;
  };
  return find('youtube', /youtube\.com\/(?:@|c\/|user\/)([\w.-]+)/i)
    ?? find('tiktok', /tiktok\.com\/@([\w.]+)/i)
    ?? find('instagram', /instagram\.com\/([\w.]+)/i)
    ?? find('x', /(?:^|\/|\.)(?:x|twitter)\.com\/@?(\w{1,15})/i);
}
