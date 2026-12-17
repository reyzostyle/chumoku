// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import { corsHeaders } from '../_shared/http.ts';
import { loadLanguage } from '../_shared/language.ts';
import { handOver, storeThumbnails, thumbUrl } from '../_shared/social.ts';
import { monid, readAccount, watchPost, worthWatching, writeRules } from '../_shared/tracker.ts';
import { mergePost, parseLink, pieces, NETWORK_NAMES, type Account, type Post } from '../_shared/tracker-core.ts';

// Keeps the tracker's tables.
// - signed in: {action:'add', input, brand?} / {action:'remove', id} / {action:'refresh'}
// - pg_cron, hourly, x-cron-secret: accounts not read for three hours.
// Owner only while it is being proven, checked here and not only in the sidebar.
const OWNER_EMAIL = 'reyzostyle@gmail.com';
const STALE_MS = 2.9 * 60 * 60 * 1000;
const BUDGET_MS = 100_000;
const WATCH_PER_RUN = 6;

const CORS = corsHeaders({ methods: 'POST, OPTIONS' });
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const must = <T>({ data, error }: { data: T; error: any }): T => {
  if (error) throw new Error(error.message);
  return data;
};

const POST_COLUMNS = 'account_id, post_id, network, kind, title, url, thumb, duration, published_at, views, likes, comments, history, watched, watch_failed';
type Row = Post & { watch_failed: boolean };

async function sync(supabase: any, userId: string, account: Account, pages: number): Promise<Map<string, string>> {
  const at = new Date().toISOString();
  const { profile, posts, files } = await readAccount(monid, account.network, account.handle, pages);
  const old = new Map<string, Row>(
    (must(await supabase.from('tracked_posts').select(POST_COLUMNS).eq('account_id', account.id)) as Row[]).map(p => [p.post_id, p]),
  );
  if (posts.length) {
    // Instagram's pictures only load on Instagram, and their links expire.
    if (account.network === 'instagram') {
      await storeThumbnails(supabase, posts.filter(p => p.thumb && !old.has(p.post_id))
        .map(p => ({ videoId: `instagram:${p.post_id}`, thumbnail: p.thumb })));
      for (const p of posts) if (p.thumb) p.thumb = thumbUrl(`instagram:${p.post_id}`);
    }
    const rows = posts.map(p => {
      const { watched: _, ...row } = mergePost(old.get(p.post_id), { ...p, account_id: account.id, history: [], watched: null }, at);
      return { ...row, user_id: userId };
    });
    must(await supabase.from('tracked_posts').upsert(rows, { onConflict: 'account_id,post_id' }));
    for (const r of rows) old.set(r.post_id, r as unknown as Row);
  }
  // An account that vanished for an hour keeps the name and picture it had.
  const known = profile.problem === 'not_found' ? {} : { name: profile.name, avatar: profile.avatar, followers: profile.followers };
  must(await supabase.from('tracked_accounts').update({ ...known, problem: profile.problem, synced_at: at }).eq('id', account.id));
  if (!profile.problem) {
    must(await supabase.from('tracked_days').upsert({
      account_id: account.id, user_id: userId, day: at.slice(0, 10), followers: profile.followers,
      views: [...old.values()].reduce((n, p) => n + (p.views ?? 0), 0),
    }, { onConflict: 'account_id,day' }));
  }
  return files;
}

// Watches what is worth watching, then rewrites the rules if anything new was seen.
async function learn(supabase: any, userId: string, files: Map<string, string>, until: number) {
  const accounts = must(await supabase.from('tracked_accounts').select('*').eq('user_id', userId)) as Account[];
  const rows = must(await supabase.from('tracked_posts').select(POST_COLUMNS).eq('user_id', userId)
    .order('published_at', { ascending: false }).limit(1000)) as Row[];
  const language = await loadLanguage(supabase, userId);
  for (const brand of new Set(accounts.map(a => a.brand))) {
    const ids = new Set(accounts.filter(a => a.brand === brand).map(a => a.id));
    const mine = rows.filter(r => ids.has(r.account_id));
    const queue = worthWatching(pieces(mine).filter(p => !p.posts.some(x => (x as Row).watch_failed)), WATCH_PER_RUN);
    let seen = 0;
    await Promise.all(Array.from({ length: 3 }, async () => {
      for (let p = queue.shift(); p && Date.now() < until; p = queue.shift()) {
        const yt = p.posts.find(x => x.network === 'youtube');
        const other = p.posts.find(x => files.has(x.post_id));
        if (!yt && !other) continue;   // its file link comes with that account's next read
        let patch: Partial<Row>;
        try {
          const source = yt
            ? { fileUri: `https://www.youtube.com/watch?v=${yt.post_id}`, mimeType: 'video/mp4' }
            : await handOver(files.get(other!.post_id)!, other!.post_id);
          patch = { watched: await watchPost(source) };
          seen++;
        } catch (e) {
          console.error('[tracker] watch', p.key, e);
          // Only a video Gemini may not open is given up on; a busy model is not.
          if (!/\(40[034]\)/.test(String(e))) continue;
          patch = { watch_failed: true };
        }
        for (const x of p.posts) {
          Object.assign(x, patch);
          await supabase.from('tracked_posts').update(patch).eq('account_id', x.account_id).eq('post_id', x.post_id);
        }
      }
    }));
    if (!seen) continue;
    const rules = await writeRules(mine, accounts, language);
    must(await supabase.from('tracker_rules').upsert({ user_id: userId, brand, rules, written_at: new Date().toISOString() }, { onConflict: 'user_id,brand' }));
  }
}

async function syncAll(supabase: any, userId: string, accounts: Account[], until: number, pages = 1) {
  const files = new Map<string, string>();
  let done = 0;
  await Promise.all(accounts.map(async a => {
    try {
      for (const [k, v] of await sync(supabase, userId, a, pages)) files.set(k, v);
      done++;
    } catch (e) { console.error('[tracker]', a.network, a.handle, e); }
  }));
  return { files, done, learning: () => learn(supabase, userId, files, until).catch(e => console.error('[tracker] learn', e)) };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: CORS });
  const until = Date.now() + BUDGET_MS;
  try {
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });

    const provided = req.headers.get('x-cron-secret');
    if (provided) {
      const secret = Deno.env.get('CRON_SECRET');
      if (!secret || provided !== secret) return json({ error: 'Unauthorized' }, 401);
      const due = must(await supabase.from('tracked_accounts').select('*')
        .or(`synced_at.is.null,synced_at.lt.${new Date(Date.now() - STALE_MS).toISOString()}`)
        .order('synced_at', { ascending: true, nullsFirst: true }).limit(40)) as (Account & { user_id: string })[];
      let done = 0;
      for (const userId of new Set(due.map(a => a.user_id))) {
        if (Date.now() > until) break;
        const r = await syncAll(supabase, userId, due.filter(a => a.user_id === userId), until);
        done += r.done;
        await r.learning();
      }
      return json({ success: true, done, due: due.length });
    }

    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    const { data: { user } } = token ? await supabase.auth.getUser(token) : { data: { user: null } };
    if (!user) return json({ error: 'Unauthorized' }, 401);
    if (user.email !== OWNER_EMAIL) return json({ error: 'Forbidden' }, 403);
    const body = await req.json().catch(() => ({}));

    if (body.action === 'remove') {
      must(await supabase.from('tracked_accounts').delete().eq('user_id', user.id).eq('id', String(body.id)));
      return json({ success: true });
    }

    if (body.action === 'add') {
      const link = parseLink(String(body.input ?? ''));
      if (!link) return json({ error: 'Paste a profile link.' }, 400);
      const account = must(await supabase.from('tracked_accounts').upsert({
        user_id: user.id, network: link.network, handle: link.handle, brand: String(body.brand || link.handle).slice(0, 60),
      }, { onConflict: 'user_id,network,handle' }).select('*').single()) as Account;
      const r = await syncAll(supabase, user.id, [account], until, 3);
      const now = must(await supabase.from('tracked_accounts').select('problem, followers').eq('id', account.id).single()) as Account;
      // Nothing came back at all: do not leave an empty account behind.
      if (!r.done || (now.problem === 'not_found' && now.followers == null)) {
        await supabase.from('tracked_accounts').delete().eq('id', account.id);
        return json({ error: r.done ? `No @${link.handle} on ${NETWORK_NAMES[link.network]}.` : `Couldn't read ${NETWORK_NAMES[link.network]} right now. Try again.` }, r.done ? 404 : 502);
      }
      (globalThis as any).EdgeRuntime?.waitUntil(r.learning());
      return json({ success: true });
    }

    if (body.action === 'refresh') {
      const accounts = must(await supabase.from('tracked_accounts').select('*').eq('user_id', user.id)) as Account[];
      const r = await syncAll(supabase, user.id, accounts, until);
      (globalThis as any).EdgeRuntime?.waitUntil(r.learning());
      return json({ success: true, done: r.done, of: accounts.length });
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (error) {
    console.error('[tracker]', error);
    return json({ error: error instanceof Error ? error.message : 'Internal server error' }, 500);
  }
});
