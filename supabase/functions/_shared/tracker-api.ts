// deno-lint-ignore-file no-explicit-any
import { watchVideo } from './analyze-video.ts';
import { callLLMWithTools } from './llm.ts';
import { appOf } from './mcp-auth.ts';
import { handOver } from './social.ts';
import { readAccount, tiktokFile, type Run } from './tracker.ts';
import {
  isOld, isShallow, periodOf, COLUMNS, COLUMN_IDS, DEFAULT_COLUMNS, NETWORKS, PLANS, cellText, cleanColumns, eventsOf, gain, parseLink, planOf, profileUrl, score, shown, shownHandle, shortNumber, signed, sortAccounts, statsOf, totals, viewsGained,
  type Account, type Board, type Day, type Exchange, type Plan, type Post, type Target, type TrackerEvent,
} from './tracker-core.ts';

// Everything a person can do, once. The page and the MCP server both call these.
//
// Accounts are shared: two people tracking the same competitor read it once and
// see the same history. Nothing runs on a schedule - an account is read when
// someone opens a board it is on, and only if the last reading is old.

export const MODEL = 'gemini-4-hydrogen';
const BOARDS = 50;
const READS_PER_DAY = 2500;              // over everyone: what the whole product may spend on reading
const FORCED_MS = 10 * 60_000;           // pressing Refresh
const DAY_MS = 86_400_000;
const FEW = 6;                           // up to this many accounts the chat sees every post at once
const MANY = 50;                         // above this many, a shorter line for each
const OPEN = 10;                         // accounts it may open for one answer beyond that

export class Refusal extends Error { constructor(message: string, readonly status = 400) { super(message); } }

const must = <T>({ data, error }: { data: T; error: any }): T => {
  if (error) throw new Error(error.message);
  return data;
};
const name = (v: unknown, fallback: string) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || fallback;
const month = () => `${new Date().toISOString().slice(0, 7)}-01`;
const today = () => new Date().toISOString().slice(0, 10);

// Selling is off until this is set: until then everyone has Pro.
const selling = () => Deno.env.get('BILLING') === 'on';

const KEEP = 60;                         // posts shown, searched and given to the chat
const pack = (p: Post) => [p.id, p.at, p.views, p.likes, p.comments];
const unpack = ([id, at, views, likes, comments]: any): Post => ({ id, at, views, likes, comments, title: '', url: '', thumb: null, video: false });

const ACCOUNT = 'id, network, handle, name, avatar, followers, problem, stats, synced_at';

// The database answers with a thousand rows at most, and a month of days for
// many accounts is more than that.
const inParts = async <T>(ids: string[], get: (some: string[]) => PromiseLike<{ data: any; error: any }>): Promise<T[]> => {
  const parts = [];
  for (let i = 0; i < ids.length; i += 25) parts.push(get(ids.slice(i, i + 25)));
  return (await Promise.all(parts)).flatMap(p => must(p) as T[]);
};

export function trackerApi(db: any, userId: string, run: Run) {
  // ── Loading ────────────────────────────────────────────────────────────────
  async function withDays(rows: Omit<Account, 'days'>[]): Promise<Account[]> {
    if (!rows.length) return [];
    const since = new Date(Date.now() - 31 * DAY_MS).toISOString().slice(0, 10);
    const days = await inParts<any>(rows.map(r => r.id), some => db.from('tracker_days').select('account_id, day, followers, views')
      .in('account_id', some).gte('day', since).order('day'));
    const starts = (await inParts<any>(rows.map(r => r.id), some => db.rpc('tracker_starts', { p_ids: some }))).filter(d => d.day < since);
    const by = new Map<string, Day[]>();
    for (const d of [...starts, ...days].sort((x, y) => (x.day < y.day ? -1 : 1))) by.set(d.account_id, [...(by.get(d.account_id) ?? []), [d.day, d.followers, d.views]]);
    return rows.map(r => ({ ...r, days: by.get(r.id) ?? [] }));
  }

  async function boards(): Promise<Board[]> {
    const rows = must(await db.from('tracker_boards').select('id, name, columns, sort, period').eq('user_id', userId).order('created_at')) as any[];
    const on = rows.length ? must(await db.from('tracker_board_accounts').select('board_id, account_id, position')
      .in('board_id', rows.map(b => b.id)).order('position')) as any[] : [];
    return rows.map(b => ({
      id: b.id, name: b.name, columns: cleanColumns(b.columns), sort: COLUMN_IDS.includes(b.sort) ? b.sort : null,
      period: periodOf(b.period), accounts: on.filter(o => o.board_id === b.id).map(o => o.account_id),
    }));
  }

  async function open() {
    let list = await boards();
    if (!list.length) { await newBoard('My accounts'); list = await boards(); }
    const ids = [...new Set(list.flatMap(b => b.accounts))];
    const [accounts, events, chat, p, apps] = await Promise.all([
      ids.length ? db.from('tracker_accounts').select(ACCOUNT).in('id', ids).then(must).then(withDays) : [],
      eventsFor(ids), history(40), plan(), connected(),
    ]);
    return { boards: list, accounts: accounts as Account[], events, chat, plan: p, apps };
  }

  const eventsFor = async (ids: string[]): Promise<TrackerEvent[]> =>
    (await inParts<TrackerEvent>(ids, some => db.from('tracker_events').select('id, account_id, kind, n, post, fresh, at').in('account_id', some).order('at', { ascending: false })))
      .sort((x, y) => Date.parse(y.at) - Date.parse(x.at));

  async function plan(): Promise<Plan> {
    const on = selling();
    const [row, beta, used] = await Promise.all([
      on ? db.from('user_tokens').select('plan').eq('user_id', userId).maybeSingle().then(must) : null,
      on ? db.from('tracker_beta').select('user_id').eq('user_id', userId).maybeSingle().then(must) : null,
      db.from('tracker_usage').select('key, count').eq('day', month()).in('key', [`messages:${userId}`, `videos:${userId}`]).then(must),
    ]);
    const of = (what: string) => (used as any[]).find(u => u.key === `${what}:${userId}`)?.count ?? 0;
    const bought = planOf((row as any)?.plan), free = on && bought === 'free' && !!beta;
    return { name: !on || free ? 'pro' : bought, billing: on, ...(free ? { beta: true } : {}), messages: of('messages'), videos: of('videos') };
  }

  const joinBeta = async (code: unknown): Promise<boolean> =>
    must(await db.rpc('tracker_join_beta', { p_user: userId, p_code: String(code ?? '').slice(0, 60) }));

  async function board(id: unknown): Promise<Board> {
    const found = (await boards()).find(b => b.id === id);
    if (!found) throw new Refusal('That table is gone.', 404);
    return found;
  }
  async function accountsOf(b: Board): Promise<Account[]> {
    if (!b.accounts.length) return [];
    const rows = await withDays(must(await db.from('tracker_accounts').select(ACCOUNT).in('id', b.accounts)));
    return b.accounts.map(id => rows.find(r => r.id === id)).filter((a): a is Account => !!a);
  }
  // Only what is on one of your boards can be read on your behalf.
  async function owned(id: unknown): Promise<any> {
    if (!(await boards()).some(b => b.accounts.includes(String(id)))) throw new Refusal('That account is not on your tables.', 404);
    return must(await db.from('tracker_accounts').select(`${ACCOUNT}, posts`).eq('id', id).single());
  }

  // ── Boards ─────────────────────────────────────────────────────────────────
  async function newBoard(title: unknown): Promise<Board> {
    if ((await boards()).length >= BOARDS) throw new Refusal(`${BOARDS} tables is the most.`);
    const row = must(await db.from('tracker_boards').insert({ user_id: userId, name: name(title, 'New table'), columns: DEFAULT_COLUMNS, sort: null, period: 30 })
      .select('id').single()) as any;
    return board(row.id);
  }

  async function saveBoard(id: unknown, change: { name?: unknown; columns?: unknown; sort?: unknown; period?: unknown; accounts?: unknown }) {
    const b = await board(id);
    const patch: Record<string, unknown> = {};
    if (change.name !== undefined) patch.name = name(change.name, b.name);
    if (change.columns !== undefined) patch.columns = cleanColumns(change.columns);
    if (change.sort !== undefined) patch.sort = COLUMN_IDS.includes(change.sort as any) ? change.sort : null;
    if (change.period !== undefined) patch.period = periodOf(change.period);
    if (Object.keys(patch).length) must(await db.from('tracker_boards').update(patch).eq('id', b.id));
    if (Array.isArray(change.accounts)) {
      // Only a new order of what is already there: adding has its own door.
      const order = [...new Set(change.accounts.map(String))].filter(a => b.accounts.includes(a));
      if (order.length) {
        must(await db.from('tracker_board_accounts').upsert(order.map((account_id, position) => ({ board_id: b.id, account_id, position })), { onConflict: 'board_id,account_id' }));
      }
    }
  }
  async function deleteBoard(id: unknown) {
    must(await db.from('tracker_boards').delete().eq('id', (await board(id)).id));
  }

  // ── Accounts ───────────────────────────────────────────────────────────────
  async function add(boardId: unknown, targets: Target[]): Promise<Account[]> {
    const all = await boards();
    const b = all.find(x => x.id === boardId);
    if (!b) throw new Refusal('That table is gone.', 404);
    const list = targets.filter(t => t && t.network in NETWORKS && typeof t.handle === 'string' && t.handle.length <= 120).slice(0, 50);
    if (!list.length) throw new Refusal('Paste a profile link.');
    must(await db.from('tracker_accounts').upsert(list.map(t => ({ network: t.network, handle: t.handle })), { onConflict: 'network,handle' }));
    const ids: string[] = [];
    for (const t of list) {
      ids.push((must(await db.from('tracker_accounts').select('id').eq('network', t.network).eq('handle', t.handle).single()) as any).id);
    }
    const fresh = [...new Set(ids)].filter(id => !b.accounts.includes(id));
    // The same account on two tables is one account: it is read once.
    const { name: tier } = await plan();
    if (new Set([...all.flatMap(x => x.accounts), ...fresh]).size > PLANS[tier].accounts) {
      throw new Refusal(tier === 'free' ? `${PLANS.free.accounts} accounts are free. There are bigger plans under Upgrade.`
        : tier === 'pro' ? `Pro tracks ${PLANS.pro.accounts} accounts.${selling() ? ' There is a bigger plan under Upgrade.' : ''}`
        : `${PLANS.unlimited.accounts} accounts is where fair use ends. Write to support@chumoku.co for more.`, 402);
    }
    if (fresh.length) {
      must(await db.from('tracker_board_accounts').upsert(fresh.map((account_id, i) => ({ board_id: b.id, account_id, position: b.accounts.length + i })), { onConflict: 'board_id,account_id' }));
    }
    return withDays(must(await db.from('tracker_accounts').select(ACCOUNT).in('id', ids)));
  }
  async function remove(boardId: unknown, accountId: unknown) {
    const b = await board(boardId);
    must(await db.from('tracker_board_accounts').delete().eq('board_id', b.id).eq('account_id', String(accountId)));
  }

  // Reads the account if its numbers are old enough to be worth paying for,
  // and answers with the row either way.
  async function read(id: unknown, force = false, over: unknown = 30): Promise<Account> {
    const row = await owned(id), deep = isShallow(row, periodOf(over));
    const age = row.synced_at ? Date.now() - Date.parse(row.synced_at) : Infinity, old = isOld(row);
    // Past the day's share the numbers that are there are shown as they are.
    if (old || deep || (force && age >= FORCED_MS)) {
      if (await spend(`reads:${userId}`, PLANS[(await plan()).name].reads)) await sync(row, deep);
      else if (!row.synced_at) throw new Refusal('That is enough reading for today. Try again tomorrow.', 429);
    }
    const { posts: _, ...account } = must(await db.from('tracker_accounts').select(`${ACCOUNT}, posts`).eq('id', row.id).single()) as any;
    return (await withDays([account]))[0];
  }

  async function sync(row: any, deep = false): Promise<Map<string, string>> {
    if (!await spend('reads', READS_PER_DAY)) throw new Refusal('Too many people are looking right now. Try again tomorrow.', 429);
    const { profile, posts, covers: reached, files } = await readAccount(run, row.network, row.handle, deep);
    const at = new Date().toISOString();
    // A gap in the answer is not news: an account that was there keeps its numbers.
    if (profile.problem === 'not_found' && row.synced_at && row.problem !== 'not_found') {
      must(await db.from('tracker_accounts').update({ synced_at: at }).eq('id', row.id));
      return files;
    }
    const before: Post[] = row.posts ?? [];
    // A page only reaches so far back. What earlier ones found past it is kept,
    // so the history grows by itself, and it counts as whole while they meet.
    const saved = [...before, ...((must(await db.from('tracker_accounts').select('older').eq('id', row.id).single()) as any).older ?? []).map(unpack)] as Post[];
    const seen = new Set(posts?.map(p => p.id));
    const past = posts?.length ? saved.filter(p => !seen.has(p.id) && reached && p.at < reached) : saved;
    const all = [...(posts ?? []), ...past].sort((x, y) => (x.at < y.at ? 1 : -1));
    const known = row.stats?.covers as string | null | undefined;
    const meet = reached != null && known !== undefined && saved.some(p => p.at >= reached);
    const covers = meet && (known == null || known < reached) ? known! : reached;
    const kept = all.slice(0, KEEP);
    const stats = profile.problem || !posts ? null : { ...statsOf(all, covers), ...(deep || row.stats?.deep ? { deep: true } : {}) };
    must(await db.from('tracker_accounts').update({
      name: profile.name ?? row.name, avatar: profile.avatar ?? row.avatar, followers: profile.followers ?? row.followers,
      problem: profile.problem, posts: kept, older: all.slice(KEEP, 900).map(pack), stats, synced_at: at,
    }).eq('id', row.id));
    if (!profile.problem) {
      const day = at.slice(0, 10);
      const had = must(await db.from('tracker_days').select('views').eq('account_id', row.id).eq('day', day).maybeSingle()) as any;
      must(await db.from('tracker_days').upsert({
        account_id: row.id, day, followers: profile.followers ?? row.followers,
        views: (had?.views ?? 0) + (before.length && posts?.length ? viewsGained(before, posts) : 0),
      }, { onConflict: 'account_id,day' }));
      const events = eventsOf(profile.followers ?? row.followers, kept, stats?.usual ?? null);
      if (events.length) {
        must(await db.from('tracker_events').upsert(events.map(e => ({ account_id: row.id, ...e, fresh: !!row.synced_at })), { onConflict: 'account_id,key', ignoreDuplicates: true }));
      }
    }
    return files;
  }

  const posts = async (id: unknown): Promise<Post[]> => (await owned(id)).posts ?? [];

  const spend = async (key: string, limit: number): Promise<boolean> => must(await db.rpc('tracker_spend', { p_key: key, p_limit: limit }));
  // Gemini is what costs here: a chat message, and a video watched, wherever it
  // was asked for.
  async function spendMonth(what: 'messages' | 'videos'): Promise<void> {
    const { name: tier } = await plan();
    const most = PLANS[tier][what];
    if (!most) throw new Refusal(what === 'messages' ? 'Chat comes with a paid plan. They are under Upgrade.' : 'Watching videos comes with a paid plan. They are under Upgrade on chumoku.co.', 402);
    if (await must(await db.rpc('tracker_spend_month', { p_key: `${what}:${userId}`, p_limit: most }))) return;
    throw new Refusal(`That was the last of ${most} ${what === 'messages' ? 'messages' : 'watched videos'} this month.${tier === 'pro' && selling() ? ' There is a bigger plan under Upgrade.' : ''}`, 402);
  }

  // ── The chat ───────────────────────────────────────────────────────────────
  const history = async (limit: number): Promise<Exchange[]> =>
    (must(await db.from('tracker_chat').select('id, q, a, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(limit)) as Exchange[]).reverse();

  // What the model is given, smallest first, so a message about two hundred
  // accounts costs about what one about five does: a line of numbers for every
  // account, the posts that stood out, and the last few exchanges. It opens the
  // posts of the accounts the question is about, and a video, itself.
  async function chat(question: unknown): Promise<Exchange> {
    const q = String(question ?? '').trim().slice(0, 2000);
    if (!q) throw new Refusal('Ask something.');
    const list = (await boards()).filter(b => b.accounts.length);
    if (!list.length) throw new Refusal('Add an account first.');
    await spendMonth('messages');

    const ids = [...new Set(list.flatMap(b => b.accounts))];
    const earlier = await history(6);
    const rows = await inParts<any>(ids, some => db.from('tracker_accounts').select(`${ACCOUNT}, posts`).in('id', some));
    const accounts = await withDays(rows.map(({ posts: _, ...r }) => r));
    const number = new Map(ids.map((id, i) => [id, i + 1]));
    const row = (id: string) => rows.find(r => r.id === id);

    const numbered: { row: any; post: Post }[] = [];
    const line = (r: any, p: Post, whose = false) => {
      let n = numbered.findIndex(x => x.post === p) + 1;
      if (!n) n = numbered.push({ row: r, post: p });
      return `  [${n}]${p.video ? ' video' : ''} ${p.at.slice(0, 10)}, ${counts(p) || 'no counts'}${whose ? ` against a usual ${shortNumber(r.stats?.usual ?? 0)}, ${NETWORKS[r.network as Account['network']].name} ${label(r)}` : ''}: ${p.title.slice(0, 120) || 'untitled'}`;
    };
    // The latest, and the best of the older ones: what worked is often not recent.
    const postsOf = (r: any, latest: number) => {
      const all = (r.posts ?? []) as Post[];
      const some = [...all.slice(0, latest), ...all.slice(latest).sort((x, y) => score(y) - score(x)).slice(0, 3)];
      return `Account ${number.get(r.id)}, ${NETWORKS[r.network as Account['network']].name} ${label(r)}\n${some.map(p => line(r, p)).join('\n') || '  no posts visible'}`;
    };

    const tables = list.map(b => {
      const on = b.accounts.map(id => accounts.find(a => a.id === id)!).filter(Boolean);
      const t = totals(on, b.period);
      return `Table "${b.name}", last ${b.period} days, together ${shown(t.followers)} followers${t.gained ? ` (${signed(t.gained)})` : ''}, ${shown(t.views)} views, ${shown(t.posts)} posts\n${on.map(a => `${number.get(a.id)}. ${NETWORKS[a.network].name} ${label(a)}: ${(ids.length > MANY ? brief : numbersOf)(a, b.period)}`).join('\n')}`;
    }).join('\n\n');

    const few = ids.length <= FEW;
    let posts = '';
    if (few) posts = `Latest posts, then the best older ones:\n${rows.map(r => postsOf(r, 14)).join('\n')}`;
    else {
      const recent = rows.filter(r => r.stats?.usual).flatMap(r => ((r.posts ?? []) as Post[])
        .filter(p => p.views != null && Date.now() - Date.parse(p.at) < 30 * DAY_MS).map(p => ({ r, p, x: p.views! / r.stats.usual })));
      recent.sort((x, y) => y.x - x.x);
      posts = `Posts of the last 30 days furthest above their account's usual views:\n${recent.slice(0, 15).map(({ r, p }) => line(r, p, true)).join('\n') || '  none'}\n\nOnly these posts are shown. Use get_posts for the accounts the question is about.`;
    }

    let watched = 0, opened = 0;
    const answer = await callLLMWithTools(
      `Today is ${today()}. A plus after a number means at least that many.\n\n${tables}\n\n${posts}${earlier.map(e => `\n\nThey asked: ${e.q.slice(0, 500)}\nYou answered: ${e.a.slice(0, 1500)}`).join('')}\n\nThey ask now: ${q}`,
      {
        model: MODEL, system: CHAT, maxTokens: 1500, maxRounds: 5,
        tools: [...(few ? [] : [{
          name: 'get_posts',
          description: `The latest posts of some accounts, with views, likes and dates, then the best older ones. Ask for all the accounts you need at once, ${OPEN} at most in one answer.`,
          parameters: { type: 'OBJECT', properties: { accounts: { type: 'ARRAY', items: { type: 'INTEGER' }, description: 'The numbers the accounts have in the tables' } }, required: ['accounts'] },
        }]), {
          name: 'watch_video',
          description: 'Watch one video and get back what is on screen and what is said. Use it only when the answer depends on what is inside a video: its hook, its format, why it worked. Never more than two in one answer.',
          parameters: { type: 'OBJECT', properties: { number: { type: 'INTEGER', description: 'The post\'s number in square brackets' } }, required: ['number'] },
        }],
        run: async ({ name: tool, args }) => {
          if (tool === 'get_posts') {
            const wanted = [...new Set((Array.isArray(args.accounts) ? args.accounts : []).map(n => ids[Number(n) - 1]).filter(Boolean))].slice(0, OPEN - opened);
            if (!wanted.length) return 'No more accounts can be opened. Answer with what you have.';
            opened += wanted.length;
            return wanted.map(id => postsOf(row(id), 12)).join('\n');
          }
          const item = numbered[Number(args.number) - 1];
          if (!item?.post.video) return 'That post is not a video.';
          if (++watched > 2) return 'That is enough videos. Answer with what you have.';
          try { await spendMonth('videos'); } catch (e) {
            if (e instanceof Refusal) return `Not watched: ${e.message} Tell them in one line, and answer from the numbers.`;
            throw e;
          }
          return await watch(item.row, item.post);
        },
      },
    );
    if (!answer.trim()) throw new Error('empty answer');
    return must(await db.from('tracker_chat').insert({ user_id: userId, q, a: answer.trim() }).select('id, q, a, created_at').single());
  }
  async function clearChat() {
    must(await db.from('tracker_chat').delete().eq('user_id', userId));
  }

  // For Claude and Codex, which have the posts but cannot open a video.
  async function watchPost(accountId: string, link: string): Promise<string> {
    const row = await owned(accountId);
    const post = (row.posts as Post[]).find(p => p.url === link || p.id === link);
    if (!post) throw new Refusal('That post is not among the ones read. Take its link from get_posts.');
    if (!post.video) throw new Refusal('That post is not a video.');
    await spendMonth('videos');
    return watch(row, post);
  }

  async function watch(row: any, post: Post): Promise<string> {
    const source = row.network === 'youtube'
      ? { fileUri: `https://www.youtube.com/watch?v=${post.id}`, mimeType: 'video/mp4' }
      : await (async () => {
        // The platforms' file links die within hours, so a fresh one is read.
        const file = row.network === 'tiktok' ? await tiktokFile(run, post.url) : (await sync(row)).get(post.id);
        if (!file) throw new Error('The platform did not give this video.');
        return handOver(file, post.id);
      })();
    return watchVideo(source, WATCH, { maxTokens: 700, models: [MODEL, 'gemini-3.8-flash'] });
  }

  // ── Apps let in over MCP ────────────────────────────────────────────────────
  // The person said yes on /connect: a code the app trades for its token within
  // ten minutes (mcp/auth.ts). Only hashes are kept.
  async function letIn(client: string, redirect: string, challenge: string): Promise<string> {
    const app = appOf(client, redirect);
    if (!app || !/^[\w-]{43}$/.test(challenge)) throw new Refusal('This app cannot be connected.');
    const code = secret('chc');
    must(await db.from('tracker_tokens').insert({ hash: await hash(code), user_id: userId, app, client: await hash(client), redirect, challenge }));
    return code;
  }
  async function connected(): Promise<string[]> {
    const rows = must(await db.from('tracker_tokens').select('app, challenge').eq('user_id', userId).order('created_at')) as any[];
    return [...new Set(rows.filter(r => !r.challenge).map(r => r.app as string))];
  }
  const disconnect = async () => { must(await db.from('tracker_tokens').delete().eq('user_id', userId)); };

  return { joinBeta, open, boards, board, accountsOf, newBoard, saveBoard, deleteBoard, add, remove, read, posts, plan, chat, clearChat, watchPost, letIn, disconnect };
}

export const secret = (kind: string) => `${kind}_${[...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('')}`;
export const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

export const counts = (p: Post) => [p.views != null && `${shortNumber(p.views)} views`, p.likes != null && `${shortNumber(p.likes)} likes`, p.comments != null && `${shortNumber(p.comments)} comments`].filter(Boolean).join(', ');
const label = (a: Pick<Account, 'network' | 'handle' | 'name'>) => [shownHandle(a.network, a.handle), a.name && `(${a.name})`].filter(Boolean).join(' ');

function numbersOf(a: Account, period: Board['period']): string {
  if (a.problem === 'not_found') return 'not found';
  const cells = COLUMN_IDS.map(c => [c, cellText(a, c, period)] as const).filter(([, v]) => v !== '–')
    .map(([c, v]) => `${COLUMNS[c].label.toLowerCase()} ${v}`);
  const g = gain(a, period);
  if (g) cells.push(`followers ${signed(g.value) || '0'} since ${g.since}`);
  if (a.problem === 'private') cells.push('private, posts not visible');
  return cells.join(', ') || 'not read yet';
}

function brief(a: Account, period: Board['period']): string {
  const g = gain(a, period)?.value, t = (c: 'followers' | 'views' | 'usual' | 'last') => cellText(a, c, period);
  return a.problem ? a.problem.replace('_', ' ') : `${t('followers')} followers${g ? ` (${signed(g)})` : ''}, ${t('views')} views, usual ${t('usual')}, last ${t('last')}`;
}

// A table as text: what Claude and Codex get.
export function table(b: Board, accounts: Account[]): string {
  const rows = sortAccounts(accounts, b).map(a => `- ${NETWORKS[a.network].name} ${label(a)}: ${numbersOf(a, b.period)}. ${profileUrl(a.network, a.handle)}`);
  return `Table "${b.name}", today is ${today()}, totals are for the last ${b.period} days. A plus after a number means at least that many.\n${rows.join('\n')}`;
}

export const targetsFrom = (text: string): Target[] =>
  text.split(/[\s,]+/).map(parseLink).filter((t): t is Target => !!t);

const CHAT = `You are the analyst and coach inside a social media tracker. You see the person's tables: accounts, their numbers and their latest posts. Unless a table's name says it is competitors or clients, the accounts are their own. Several tables usually mean several projects, so keep them apart and name the one you mean.

Answer the question first, in the first sentence. Then only what backs it up.
- Use the numbers in front of you and name the posts you mean by their topic, never by the number in brackets.
- Judge a post against that account's usual views, not against a bigger account.
- A post younger than three days is still collecting views. Likes mean little where views are shown.
- When they ask what to do, be decisive: what to double down on, what to stop, what to post next, each tied to posts that show it. When the numbers do not show a pattern, say so in one line and name the cheapest way to find out. Never invent one, and leave out advice that would fit any creator.
- Asked for an idea or a script, build it on the format of a post that beat their usual, and say which one and by how much. A script is ready to film: the first line and what is on screen in the first second, then each beat as a line to say and a thing to show, then the ending. It may run to 220 words.
- A video is worth watching only if the question is about what is inside it, or a script should follow it.
- Under 130 words unless they ask for more. Plain sentences and short "- " bullets. **Bold** at most two things. No headings, no tables, no long dashes, no closing offer to help.
- Write in the language of the question.`;

const WATCH = `Report what is in this video, in under 120 words: the first words said or shown, what is on screen in the first second, what happens after that and in what order, the format, and how it ends. Facts only, no praise and no advice.`;
