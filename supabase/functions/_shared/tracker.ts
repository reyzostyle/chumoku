// deno-lint-ignore-file no-explicit-any
import { watchVideo } from './analyze-video.ts';
import { callLLM } from './llm.ts';
import { parseModelJson } from './json.ts';
import { languageRule } from './language.ts';
import { NETWORK_NAMES, ageDays, median, pieces, timesUsual, usuals, type Account, type Network, type Piece, type Post, type Watched } from './tracker-core.ts';

// Where the tracker's numbers come from and what is made of them. Two services
// and nothing else: Monid reads the four platforms, Gemini watches and thinks.

// ── Monid ────────────────────────────────────────────────────────────────────
// AnyAPI behind it answers for every platform in one shape and switches source
// by itself when one is down. Passed in, so a local run can go through the CLI.
export type Run = (endpoint: string, body: Record<string, unknown>) => Promise<any>;

export const monid: Run = async (endpoint, body) => {
  const key = Deno.env.get('MONID_API_KEY');
  if (!key) throw new Error('MONID_API_KEY is not set');
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const res = await fetch('https://api.monid.ai/v1/run', {
    method: 'POST', headers,
    body: JSON.stringify({ provider: 'anyapi', endpoint, input: { body }, maxCost: 0.01 }),
  });
  let run = await res.json().catch(() => null);
  for (let i = 0; i < 30 && run?.runId && ['READY', 'RUNNING'].includes(run.status); i++) {
    await new Promise(ok => setTimeout(ok, 2000));
    run = await (await fetch(`https://api.monid.ai/v1/runs/${run.runId}`, { headers })).json();
  }
  if (run?.status !== 'COMPLETED' || !run.output) {
    throw new Error(`Monid ${endpoint} ${res.status}: ${run?.reason ?? run?.message ?? run?.status ?? 'no answer'}`);
  }
  return run.output;
};

// ── Reading an account ───────────────────────────────────────────────────────
export interface Reading {
  profile: Pick<Account, 'handle' | 'name' | 'avatar' | 'followers' | 'problem'>;
  posts: Omit<Post, 'account_id' | 'history' | 'watched'>[];
}
type Raw = Reading['posts'][number];

const PROFILE: Record<Network, string> = {
  youtube: '/youtube.channel', tiktok: '/tiktok.profile', instagram: '/instagram.profile', x: '/twitter.profile',
};
// Instagram's post list has no view counts and its reel list has no photos.
// On X one of the sources answers without view counts, so the good ones are
// named, in the order to try them (compared 2026-12-17).
const LISTS: Record<Network, { endpoint: string; key: string; kind?: Post['kind']; routes?: string[] }[]> = {
  youtube: [{ endpoint: '/youtube.channel_shorts', key: 'shorts', kind: 'short' }, { endpoint: '/youtube.channel_videos', key: 'videos', kind: 'video' }],
  tiktok: [{ endpoint: '/tiktok.profile_videos', key: 'videos', kind: 'short' }],
  instagram: [{ endpoint: '/instagram.user_reels', key: 'reels', kind: 'short' }, { endpoint: '/instagram.user_posts', key: 'posts' }],
  x: [{ endpoint: '/twitter.user_tweets', key: 'tweets', routes: ['armadillo', 'backchannel', 'getxapi'] }],
};

const seconds = (r: any): number | null => {
  // Some sources answer 0 for "not known".
  if (r.durationSeconds != null) return Number(r.durationSeconds) || null;
  const clock: string | undefined = r.duration ?? r.lengthText;
  if (!clock || !/^[\d:]+$/.test(clock)) return null;
  return clock.split(':').reduce((s, n) => s * 60 + Number(n), 0);
};
const count = (v: any): number | null => (v == null ? null : Number(v));

// The file itself, for the model to watch. Signed links die within hours, so it
// is read off a fresh list and never stored.
export const fileOf = (r: any): string | null => r.videoUrl ?? r.media?.find((m: any) => m.videoUrl)?.videoUrl ?? null;

export function toPost(network: Network, r: any, kind?: Post['kind']): Raw | null {
  if (!r?.id || !r.createdUtc) return null;
  const video = !!fileOf(r);
  if (network === 'x') {
    // Replies and reposts are conversation, not posts.
    if (r.isReply || r.retweetedPost || String(r.text ?? '').startsWith('@')) return null;
    kind = video ? 'short' : r.media?.length ? 'photo' : 'text';
  }
  // A pinned post is already in the list by date; on Instagram a clip in the
  // photo list is the same reel without its views.
  if (network === 'instagram' && !kind) {
    if (r.productType === 'clips') return null;
    kind = video ? 'short' : 'photo';
  }
  return {
    post_id: String(r.id), network, kind: kind ?? 'video',
    title: String(r.title ?? r.caption ?? r.text ?? '').slice(0, 500),
    url: r.url ?? '',
    thumb: r.image ?? r.media?.[0]?.url ?? null,
    duration: seconds(r),
    published_at: new Date(r.createdUtc * 1000).toISOString(),
    views: count(r.views ?? r.plays),
    likes: count(r.likes), comments: count(r.comments ?? r.replies),
  };
}

export async function readAccount(run: Run, network: Network, handle: string, pages = 1): Promise<Reading & { files: Map<string, string> }> {
  const answer = await run(PROFILE[network], { handle });
  const p = answer?.data;
  const files = new Map<string, string>();
  if (!p) return { profile: { handle, name: null, avatar: null, followers: null, problem: 'not_found' }, posts: [], files };
  const profile: Reading['profile'] = {
    handle: String(p.handle ?? handle).replace(/^@/, ''),
    name: p.displayName ?? p.title ?? null, avatar: p.avatarUrl ?? null,
    followers: count(p.followers ?? p.subscribers), problem: p.private ? 'private' : null,
  };
  if (profile.problem) return { profile, posts: [], files };

  const posts = new Map<string, Raw>();
  await Promise.all(LISTS[network].map(async ({ endpoint, key, kind, routes = [undefined] as (string | undefined)[] }) => {
    let cursor: string | undefined;
    let route = 0;
    for (let i = 0; i < pages; i++) {
      const ask = () => run(endpoint, { handle, ...(cursor ? { cursor } : {}), ...(routes[route] ? { route: routes[route] } : {}) });
      let page;
      // A cursor belongs to the source that gave it, so only the first page may switch.
      for (;;) {
        try { page = await ask(); break; } catch (e) {
          if (i > 0 || route >= routes.length - 1) throw e;
          route++;
        }
      }
      for (const r of page?.data?.[key] ?? []) {
        const post = toPost(network, r, kind);
        if (!post) continue;
        posts.set(post.post_id, post);
        const file = fileOf(r);
        if (file) files.set(post.post_id, file);
      }
      cursor = page?.data?.nextCursor ?? undefined;
      if (!cursor) break;
    }
  }));
  return { profile, posts: [...posts.values()], files };
}

// ── Watching ─────────────────────────────────────────────────────────────────
const WATCH = `Watch this short video and report only what is on screen and what is said. No praise, no advice.

Return JSON:
{
  "hook": "the first words said or shown, verbatim, up to 12 words, in their original language",
  "first_second": "what is on screen in the very first second, under 12 words",
  "about": "what the video is about, under 14 words",
  "format": "2 to 4 words naming the format, e.g. talking head, motion graphics, screen recording, before and after",
  "face": true if a real person's face is on camera at any point, else false
}`;

export async function watchPost(source: { fileUri: string; mimeType: string }): Promise<Watched> {
  const w = parseModelJson<Watched>(await watchVideo(source, WATCH, { maxTokens: 600 }));
  return {
    hook: String(w.hook ?? '').slice(0, 140), first_second: String(w.first_second ?? '').slice(0, 140),
    about: String(w.about ?? '').slice(0, 160), format: String(w.format ?? '').slice(0, 40), face: !!w.face,
  };
}

// The two ends first: a rule comes out of what beat the usual set against what
// fell under it, and the middle teaches nothing.
export function worthWatching(all: Piece[], limit: number): Piece[] {
  const todo = all.filter(p => !p.watched && p.best != null && p.posts.some(x => x.kind === 'short'));
  const ranked = [...todo].sort((a, b) => b.best! - a.best!);
  const out: Piece[] = [];
  while (out.length < limit && ranked.length) {
    out.push(ranked.shift()!);
    if (out.length < limit && ranked.length) out.push(ranked.pop()!);
  }
  return out;
}

// ── The rules ────────────────────────────────────────────────────────────────
// The model words a rule and names the videos that follow it. The numbers under
// it are counted here: asked for proof in words, it miscounted (2026-12-17).
export interface Rule { text: string; posts: string[]; times: number; rest: number }
const CLEAR_GAP = 1.5;

const RULES = `You read one creator's own numbers and tell them what their audience responds to.

Every video lists how many times the account's usual views it got on each platform, and what is in it.

How to read it:
- 1x is an ordinary day. Only clear gaps mean something: 1.5x and up worked, 0.6x and under did not.
- A video that did fine on one platform and died on another was not shown there. That is the platform, not the video: never draw a content rule from it.
- A rule needs at least 3 videos behind it AND something on the other side that lacks it. Before writing one, look through the whole list for videos that break it; if there are nearly as many, there is no rule. If the numbers do not separate anything, return fewer rules, or none. An empty list is a correct answer.
- Compare like with like: do not judge a post from one account by another account's usual.

Write each rule as one plain sentence telling them what to do, under 14 words, naming the concrete thing (the opening, the topic, the format, the length). No "consider", no "try to", no marketing words, no dashes.
"videos" lists EVERY video in the list that follows the rule, including the ones that did badly. Leaving a bad one out makes the rule a lie.

Return JSON: {"rules":[{"text":"...","videos":[1,2,3]}]}, at most 5, strongest first.`;

export async function writeRules(posts: Post[], accounts: Account[], language: string | null): Promise<Rule[]> {
  const usual = usuals(posts);
  const handle = new Map(accounts.map(a => [a.id, a.handle]));
  // Every finished video, not only the watched ones: those are the two ends,
  // and a rule read off the ends alone is wrong about the middle.
  const seen = pieces(posts).filter(p => p.best != null && ageDays(p) >= 3 && p.posts.some(x => x.kind !== 'photo')).slice(0, 80);
  if (seen.filter(p => p.watched).length < 6) return [];
  // The middle of every reading, so one lucky video cannot carry a rule.
  const typical = (list: Piece[]) => {
    const all = list.flatMap(p => p.posts.map(x => timesUsual(x, usual))).filter((n): n is number => n != null);
    return all.length ? median(all) : 0;
  };
  // Short numbers instead of the real keys: the model copies "12" correctly.
  const lines = seen.map((p, i) => {
    const where = p.posts.map(x => {
      const t = timesUsual(x, usual);
      return t == null ? null : `${NETWORK_NAMES[x.network]} @${handle.get(x.account_id)} ${t.toFixed(1)}x (${x.views} views)`;
    }).filter(Boolean).join(', ');
    const w = p.watched;
    const length = p.posts.find(x => x.duration != null)?.duration;
    const inside = w
      ? `opens with: "${w.hook}" | first second: ${w.first_second} | about: ${w.about} | format: ${w.format}${w.face ? ', face on camera' : ', no face'}`
      : `titled: "${p.title.slice(0, 90)}" | not watched`;
    return `[${i + 1}] ${where}\n  ${inside}${length ? ` | ${Math.round(length)}s` : ''}`;
  });
  for (let attempt = 0; ; attempt++) {
    try {
      const text = await callLLM(`${lines.join('\n')}${languageRule(language)}`, { system: RULES, maxTokens: 2500, tier: 'writer' });
      return (parseModelJson<{ rules: { text: string; videos: number[] }[] }>(text).rules ?? [])
        .map(r => {
          const follow = new Set((r.videos ?? []).map(n => seen[Number(n) - 1]).filter(Boolean));
          const times = typical([...follow]), rest = typical(seen.filter(p => !follow.has(p)));
          return { text: String(r.text ?? ''), posts: [...follow].map(p => p.key), times, rest };
        })
        .filter(r => r.text && r.posts.length >= 3 && seen.length - r.posts.length >= 3 && r.times >= r.rest * CLEAR_GAP)
        .slice(0, 4);
    } catch (e) {
      if (attempt) throw e;
    }
  }
}
