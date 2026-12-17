// deno-lint-ignore-file no-explicit-any
import { profileUrl, type Account, type Network, type Post } from './tracker-core.ts';

// Reading a public account through Monid. One table says which calls each
// network needs; everything else is turning their dialects into one Post.

// Passed in, so a local run can go through the command line instead.
export type Run = (provider: string, endpoint: string, input: Record<string, unknown>) => Promise<any>;

export const monid: Run = async (provider, endpoint, input) => {
  const key = Deno.env.get('MONID_API_KEY');
  if (!key) throw new Error('MONID_API_KEY is not set');
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const res = await fetch('https://api.monid.ai/v1/run', {
    method: 'POST', headers,
    body: JSON.stringify({ provider, endpoint, input: provider === 'anyapi' ? { body: input } : { queryParams: input }, maxCost: 0.01 }),
  });
  let run = await res.json().catch(() => null);
  for (let i = 0; i < 40 && run?.runId && ['READY', 'RUNNING'].includes(run.status); i++) {
    await new Promise(ok => setTimeout(ok, 1500));
    run = await (await fetch(`https://api.monid.ai/v1/runs/${run.runId}`, { headers })).json();
  }
  if (run?.status !== 'COMPLETED' || !run.output) {
    throw new Error(`Monid ${endpoint} ${res.status}: ${run?.reason ?? run?.message ?? run?.status ?? 'no answer'}`);
  }
  return run.output;
};

export interface Reading {
  profile: Pick<Account, 'name' | 'avatar' | 'followers' | 'problem'>;
  posts: Post[] | null;             // null: this network gives no posts
  covers: string | null;             // see statsOf
  files: Map<string, string>;        // post id -> the video file, good for hours
}

// ── What to ask ──────────────────────────────────────────────────────────────
interface Call { endpoint: string; input: Record<string, unknown>; list?: string; provider?: string; routes?: string[]; keep?: (r: any) => boolean }
const call = (endpoint: string, input: Record<string, unknown>, list?: string, rest: Partial<Call> = {}): Call => ({ endpoint, input, list, ...rest });

function callsFor(network: Network, handle: string): { profile: Call; posts: Call[] } {
  const url = profileUrl(network, handle);
  const h = { handle }, u = { username: handle };
  switch (network) {
    case 'youtube': {
      const who = /^UC[\w-]{22}$/.test(handle) ? { channelId: handle } : h;
      return { profile: call('/youtube.channel', who), posts: [call('/youtube.channel_shorts', who, 'shorts'), call('/youtube.channel_videos', who, 'videos')] };
    }
    case 'tiktok': return { profile: call('/tiktok.profile', h), posts: [call('/tiktok.profile_videos', h, 'videos')] };
    // The post list has no view counts and the reel list has no photos; a clip
    // in the post list is the same reel without its views.
    case 'instagram': return { profile: call('/instagram.profile', h), posts: [
      call('/instagram.user_reels', h, 'reels'), call('/instagram.user_posts', h, 'posts', { keep: r => r.productType !== 'clips' })] };
    // One of X's sources answers without view counts, so the good ones are
    // named, in the order to try them (compared 2026-12-17).
    case 'x': return { profile: call('/twitter.profile', h), posts: [call('/twitter.user_tweets', h, 'tweets', {
      routes: ['armadillo', 'backchannel', 'getxapi'], keep: r => !r.isReply && !r.retweetedPost && !String(r.text ?? '').startsWith('@') })] };
    case 'threads': return { profile: call('/threads.profile', u), posts: [call('/threads.user_posts', h, 'posts')] };
    case 'facebook': return { profile: call('/facebook.profile', { url }), posts: [
      call('/facebook.profile_reels', { url }, 'reels'), call('/facebook.profile_posts', { url }, 'posts', { keep: r => !/\/reel\//.test(r.url ?? '') })] };
    case 'linkedin': return handle.startsWith('company/')
      ? { profile: call('/linkedin.company', { url }), posts: [call('/linkedin.company_posts', { url, limit: 20 }, 'items')] }
      : { profile: call('/linkedin.profile', { url }), posts: [call('/linkedin.profile_posts_full', { url }, 'items')] };
    case 'twitch': return { profile: call('/twitch/profile', h, undefined, { provider: 'scrapecreators' }), posts: [] };
    case 'telegram': return { profile: call('/telegram.channel', h), posts: [call('/telegram.channel_posts', h, 'posts')] };
    case 'reddit': {
      const name = handle.replace(/^\w+\//, '');
      return handle.startsWith('r/')
        ? { profile: call('/reddit.subreddit_details', { subreddit: name }), posts: [call('/reddit.subreddit_posts', { subreddit: name, sort: 'new' }, 'posts')] }
        : { profile: call('/reddit.profile', { username: name }), posts: [call('/reddit.user_posts', { username: name }, 'posts')] };
    }
    case 'bluesky': return { profile: call('/bluesky.profile', h), posts: [call('/bluesky.user_posts', h, 'posts', { keep: r => r.authorHandle === handle })] };
    case 'pinterest': return { profile: call('/pinterest/profile', u, undefined, { provider: 'litescrape' }), posts: [] };
    case 'snapchat': return { profile: call('/snapchat.profile', u), posts: [] };
    case 'spotify': return { profile: call('/spotify.artist', { id: handle }), posts: [] };
    case 'soundcloud': return { profile: call('/soundcloud/artist', h, undefined, { provider: 'scrapecreators' }), posts: [] };
    case 'github': return { profile: call('/github.user', h), posts: [] };
    case 'truthsocial': return { profile: call('/truthsocial.profile', h), posts: [call('/truthsocial.user_posts', h, 'posts')] };
  }
}

// ── One shape out of many ────────────────────────────────────────────────────
const first = (...v: any[]) => v.find(x => x != null && x !== '');
const num = (...v: any[]): number | null => { const n = Number(first(...v) ?? NaN); return Number.isFinite(n) ? n : null; };
const fileOf = (r: any): string | null => first(r.videoUrl, r.media?.find?.((m: any) => m.videoUrl)?.videoUrl, r.postVideo?.url) ?? null;

const timeOf = (r: any): number => (r?.createdUtc ? r.createdUtc * 1000 : Date.parse(r?.publishedAt ?? ''));

function addressOf(network: Network, r: any): string {
  if (network === 'twitch') return `https://www.twitch.tv/videos/${r.id}`;
  if (network === 'reddit' && r.permalink) return `https://www.reddit.com${r.permalink}`;
  if (network === 'bluesky') return `https://bsky.app/profile/${r.authorHandle}/post/${r.id}`;
  const code = first(r.code, r.shortcode, r.shortCode);
  if (network === 'instagram' && code) return `https://www.instagram.com/p/${code}/`;
  return String(first(r.url, r.shareUrl) ?? '');
}

export function toPost(network: Network, r: any): Post | null {
  const at = timeOf(r);
  if (!r?.id || !Number.isFinite(at)) return null;
  const e = r.engagement ?? {};
  return {
    id: String(r.id),
    title: String(first(r.title, r.caption, r.text) ?? '').replace(/\s+/g, ' ').trim().slice(0, 220),
    url: addressOf(network, r),
    thumb: first(r.image, r.thumbnail, r.thumbnailUrl, r.previewThumbnailURL, r.media?.[0]?.image, r.media?.[0]?.url, r.images?.[0]?.url) ?? null,
    at: new Date(at).toISOString(),
    video: network === 'youtube' || network === 'twitch' || !!fileOf(r),
    views: num(r.views, r.plays, r.viewCount),
    // YouTube's list says 0 where it does not know.
    likes: network === 'youtube' && !r.likes ? null : num(r.likes, r.likeCount, e.reactions?.length === undefined ? e.reactions : undefined, e.likes, r.score,
      Array.isArray(r.reactions) && r.reactions.length ? r.reactions.reduce((n: number, x: any) => n + (x.count ?? 0), 0) : undefined),
    comments: num(r.comments, r.commentCount, r.replies, r.replyCount, r.numComments, e.comments),
  };
}

function toProfile(p: any): Reading['profile'] {
  // Snapchat answers with a list of one.
  if (Array.isArray(p?.items)) p = p.items[0];
  if (p?.profile) p = p.profile;
  const name = first(p?.displayName, p?.fullName, p?.full_name, p?.title, p?.name, p?.username, p?.login, p?.handle,
    [p?.firstName, p?.lastName].filter(Boolean).join(' '));
  if (!p || (!name && !p.id)) return { name: null, avatar: null, followers: null, problem: 'not_found' };
  return {
    name: p.firstName ? `${p.firstName} ${p.lastName ?? ''}`.trim() : name ?? null,
    avatar: first(p.avatarUrl, p.profilePicUrl, p.profileImageURL, p.avatar_url, p.photo, p.logoUrl, p.iconUrl, p.image_medium_url, p.image) ?? null,
    followers: num(p.followers, p.subscribers, p.followerCount, p.followers_count, p.follower_count),
    problem: p.private || p.isPrivate ? 'private' : null,
  };
}

// TikTok's links in a post list open only with its own cookies, so a file that
// anyone may download is asked for by the post. Some sources answer with a page
// address instead of a file (2026-12-17), so they are tried by name.
export async function tiktokFile(run: Run, url: string): Promise<string | null> {
  for (const route of ['armadillo', 'osprey', 'anteater']) {
    const d = (await run('anyapi', '/tiktok.video_download', { url, route }).catch(() => null))?.data;
    const file = [d?.sdVideoUrl, d?.videoUrl].find(u => u && !u.includes('www.tiktok.com/'));
    if (file) return file;
  }
  return null;
}

// Asked once for an account someone looks at over months: a page costs about a
// twentieth of a cent and holds ten to thirty posts.
const PAGES = 12, BACK_MS = 400 * 86_400_000, PATIENCE_MS = 60_000;

export async function readAccount(run: Run, network: Network, handle: string, deep = false): Promise<Reading> {
  const began = Date.now();
  const { profile: ask, posts: lists } = callsFor(network, handle);
  const answer = await run(ask.provider ?? 'anyapi', ask.endpoint, ask.input);
  const raw = answer?.found === false ? null : answer?.data ?? (ask.provider ? answer : null);
  const profile = toProfile(raw);
  // Reddit answers 0 for people whatever they have, and nothing for communities.
  if (network === 'reddit') profile.followers = null;
  const files = new Map<string, string>();
  if (profile.problem) return { profile, posts: [], covers: null, files };

  const posts = new Map<string, Post>();
  let covers: string | null = null;
  const reach = (at: string) => { if (!covers || at > covers) covers = at; };
  const take = (list: any[], more: boolean, keep?: Call['keep'], last = true) => {
    const found = list.filter(r => !keep || keep(r)).map(r => ({ r, post: toPost(network, r) })).filter(x => x.post) as { r: any; post: Post }[];
    for (const { r, post } of found) {
      posts.set(post.id, post);
      const file = fileOf(r);
      if (file) files.set(post.id, file);
    }
    // The last one in the list, not the oldest: a pinned post is old and first.
    // Replies count here too, since the page reached that far back.
    const end = more ? timeOf(list[list.length - 1]) : NaN;
    if (last && Number.isFinite(end)) reach(new Date(end).toISOString());
  };
  if (network === 'twitch') take(raw.allVideos ?? [], (raw.allVideos?.length ?? 0) >= 12);

  // A list that fails leaves the profile standing: half a row beats none. All
  // of them failing is a failed read.
  const done = await Promise.allSettled(lists.map(async l => {
    const routes = l.routes ?? [undefined];
    for (let i = 0; ; i++) {
      try {
        const ask = (cursor?: string) => run('anyapi', l.endpoint, { ...l.input, ...(routes[i] ? { route: routes[i] } : {}), ...(cursor ? { cursor } : {}) });
        let page = await ask();
        const ids = new Set<string>();
        for (let n = 1; ; n++) {
          const list: any[] = page?.data?.[l.list!] ?? [], cursor = page?.data?.nextCursor;
          const fresh = list.filter(x => !ids.has(String(x.id))).length;
          for (const x of list) ids.add(String(x.id));
          const end = list.length ? timeOf(list[list.length - 1]) : NaN;
          const on = deep && cursor && fresh && n < PAGES && !(end < Date.now() - BACK_MS) && Date.now() - began < PATIENCE_MS;
          // What was read stands when an older page does not come.
          const next = on ? await ask(cursor).catch(() => null) : null;
          const done = !next?.data?.[l.list!]?.length;
          take(list, (!!cursor && !(next?.data && done)) || list.length >= Number(l.input.limit ?? Infinity), l.keep, done);
          if (done) return;
          page = next;
        }
      } catch (e) { if (i >= routes.length - 1) throw e; }
    }
  }));
  if (lists.length && done.every(d => d.status === 'rejected')) throw (done[0] as PromiseRejectedResult).reason;
  const sorted = [...posts.values()].sort((a, b) => (a.at < b.at ? 1 : -1));
  return { profile, posts: lists.length || network === 'twitch' ? sorted : null, covers, files };
}
