// deno-lint-ignore-file no-explicit-any
import { watchVideo } from './analyze-video.ts';
import { callLLMWithTools } from './llm.ts';
import { handOver } from './social.ts';
import { readAccount, tiktokFile, type Run } from './tracker.ts';
import {
  COLUMNS, COLUMN_IDS, DEFAULT_COLUMNS, NETWORKS, PLANS, cellText, cleanColumns, eventsOf, gain, parseLink, profileUrl, score, shownHandle, shortNumber, signed, sortAccounts, statsOf, viewsGained,
  type Account, type Board, type Day, type Exchange, type Plan, type Post, type Target, type TrackerEvent,
} from './tracker-core.ts';

// Everything a person can do, once. The page and the MCP server both call these.
//
// Accounts are shared: two people tracking the same competitor read it once and
// see the same history. Nothing runs on a schedule - an account is read when
// someone opens a board it is on, and only if the last reading is old.

export const MODEL = 'gemini-4-hydrogen';
const BOARDS = 20;
const READS_PER_DAY = 2500;              // over everyone: what the whole product may spend on reading
const STALE_MS = 12 * 3_600_000;         // opening a board
const FORCED_MS = 10 * 60_000;           // pressing Refresh
const DAY_MS = 86_400_000;

export class Refusal extends Error { constructor(message: string, readonly status = 400) { super(message); } }

const must = <T>({ data, error }: { data: T; error: any }): T => {
  if (error) throw new Error(error.message);
  return data;
};
const name = (v: unknown, fallback: string) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || fallback;
const month = () => `${new Date().toISOString().slice(0, 7)}-01`;
const today = () => new Date().toISOString().slice(0, 10);

// Selling is off until this is set: until then everyone has the whole plan.
const billing = () => Deno.env.get('BILLING') === 'on';

const ACCOUNT = 'id, network, handle, name, avatar, followers, problem, stats, synced_at';

export function trackerApi(db: any, userId: string, run: Run) {
  // ── Loading ────────────────────────────────────────────────────────────────
  async function withDays(rows: Omit<Account, 'days'>[]): Promise<Account[]> {
    if (!rows.length) return [];
    const since = new Date(Date.now() - 31 * DAY_MS).toISOString().slice(0, 10);
    const days = must(await db.from('tracker_days').select('account_id, day, followers, views')
      .in('account_id', rows.map(r => r.id)).gte('day', since).order('day')) as any[];
    const by = new Map<string, Day[]>();
    for (const d of days) by.set(d.account_id, [...(by.get(d.account_id) ?? []), [d.day, d.followers, d.views]]);
    return rows.map(r => ({ ...r, days: by.get(r.id) ?? [] }));
  }

  async function boards(): Promise<Board[]> {
    const rows = must(await db.from('tracker_boards').select('id, name, columns, sort, period').eq('user_id', userId).order('created_at')) as any[];
    const on = rows.length ? must(await db.from('tracker_board_accounts').select('board_id, account_id, position')
      .in('board_id', rows.map(b => b.id)).order('position')) as any[] : [];
    return rows.map(b => ({
      id: b.id, name: b.name, columns: cleanColumns(b.columns), sort: COLUMN_IDS.includes(b.sort) ? b.sort : null,
      period: b.period === 7 ? 7 : 30, accounts: on.filter(o => o.board_id === b.id).map(o => o.account_id),
    }));
  }

  async function open() {
    let list = await boards();
    if (!list.length) { await newBoard('My accounts'); list = await boards(); }
    const ids = [...new Set(list.flatMap(b => b.accounts))];
    const [accounts, events, chat, p, key] = await Promise.all([
      ids.length ? db.from('tracker_accounts').select(ACCOUNT).in('id', ids).then(must).then(withDays) : [],
      eventsFor(ids), history(40), plan(),
      db.from('tracker_keys').select('created_at').eq('user_id', userId).maybeSingle().then(must),
    ]);
    return { boards: list, accounts: accounts as Account[], events, chat, plan: p, connectedAt: (key as any)?.created_at ?? null };
  }

  const eventsFor = async (ids: string[]): Promise<TrackerEvent[]> => (ids.length
    ? must(await db.from('tracker_events').select('id, account_id, kind, n, post, fresh, at').in('account_id', ids).order('at', { ascending: false })) : []);

  async function plan(): Promise<Plan> {
    const on = billing();
    const [row, used] = await Promise.all([
      on ? db.from('user_tokens').select('plan').eq('user_id', userId).maybeSingle().then(must) : null,
      db.from('tracker_usage').select('count').eq('day', month()).eq('key', `messages:${userId}`).maybeSingle().then(must),
    ]);
    return { name: on && ((row as any)?.plan ?? 'free') === 'free' ? 'free' : 'pro', billing: on, messages: (used as any)?.count ?? 0 };
  }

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
    if (change.period !== undefined) patch.period = change.period === 7 ? 7 : 30;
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
    const list = targets.filter(t => t && t.network in NETWORKS && typeof t.handle === 'string' && t.handle.length <= 120).slice(0, 20);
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
      throw new Refusal(tier === 'free' ? `${PLANS.free.accounts} accounts are free. Pro, in Settings, tracks ${PLANS.pro.accounts}.` : `${PLANS.pro.accounts} accounts is the most. Remove one first.`, 402);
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
  async function read(id: unknown, force = false): Promise<Account> {
    const row = await owned(id);
    const age = row.synced_at ? Date.now() - Date.parse(row.synced_at) : Infinity;
    // Past the day's share the numbers that are there are shown as they are.
    if (age >= (force ? FORCED_MS : STALE_MS)) {
      if (await spend(`reads:${userId}`, PLANS[(await plan()).name].reads)) await sync(row);
      else if (!row.synced_at) throw new Refusal('That is enough reading for today. Try again tomorrow.', 429);
    }
    const { posts: _, ...account } = must(await db.from('tracker_accounts').select(`${ACCOUNT}, posts`).eq('id', row.id).single()) as any;
    return (await withDays([account]))[0];
  }

  async function sync(row: any): Promise<Map<string, string>> {
    if (!await spend('reads', READS_PER_DAY)) throw new Refusal('Too many people are looking right now. Try again tomorrow.', 429);
    const { profile, posts, covers, files } = await readAccount(run, row.network, row.handle);
    const at = new Date().toISOString();
    // A gap in the answer is not news: an account that was there keeps its numbers.
    if (profile.problem === 'not_found' && row.synced_at && row.problem !== 'not_found') {
      must(await db.from('tracker_accounts').update({ synced_at: at }).eq('id', row.id));
      return files;
    }
    const before: Post[] = row.posts ?? [];
    const kept = posts?.length ? posts : before;
    const stats = profile.problem || !posts ? null : statsOf(kept, covers);
    must(await db.from('tracker_accounts').update({
      name: profile.name ?? row.name, avatar: profile.avatar ?? row.avatar, followers: profile.followers ?? row.followers,
      problem: profile.problem, posts: kept, stats, synced_at: at,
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
  // One message, or one video watched for Claude or Codex: what Gemini costs.
  async function spendMessage() {
    const { name: tier } = await plan();
    if (await must(await db.rpc('tracker_spend_month', { p_key: `messages:${userId}`, p_limit: PLANS[tier].messages }))) return;
    throw new Refusal(tier === 'free' ? `That was the last of ${PLANS.free.messages} free messages this month. Pro, in Settings, has ${PLANS.pro.messages}.` : `That was the last of ${PLANS.pro.messages} messages this month.`, 402);
  }

  // ── The chat ───────────────────────────────────────────────────────────────
  const history = async (limit: number): Promise<Exchange[]> =>
    (must(await db.from('tracker_chat').select('id, q, a, created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(limit)) as Exchange[]).reverse();

  // The model sees every table as it is on screen, then each account's latest
  // posts with their numbers. It opens a video itself when the question needs one.
  async function chat(question: unknown): Promise<Exchange> {
    const q = String(question ?? '').trim().slice(0, 2000);
    if (!q) throw new Refusal('Ask something.');
    const list = (await boards()).filter(b => b.accounts.length);
    if (!list.length) throw new Refusal('Add an account first.');
    await spendMessage();

    const ids = [...new Set(list.flatMap(b => b.accounts))];
    const earlier = await history(6);
    const rows = must(await db.from('tracker_accounts').select(`${ACCOUNT}, posts`).in('id', ids)) as any[];
    const accounts = await withDays(rows.map(({ posts: _, ...r }) => r));
    const each = Math.max(4, Math.min(20, Math.floor(150 / ids.length)));
    const numbered: { row: any; post: Post }[] = [];
    const listing = rows.map(row => {
      // The latest, and the best of the older ones: what worked is often not recent.
      const all = (row.posts ?? []) as Post[];
      const some = [...all.slice(0, each), ...all.slice(each).sort((x, y) => score(y) - score(x)).slice(0, 3)];
      const lines = some.map(p => {
        numbered.push({ row, post: p });
        return `  [${numbered.length}]${p.video ? ' video' : ''} ${p.at.slice(0, 10)}, ${counts(p) || 'no counts'}: ${p.title.slice(0, 120) || 'untitled'}`;
      });
      return `${NETWORKS[row.network as Account['network']].name} ${label(row)}\n${lines.join('\n') || '  no posts visible'}`;
    });

    let watched = 0;
    const answer = await callLLMWithTools(
      `${list.map(b => table(b, b.accounts.map(id => accounts.find(a => a.id === id)!))).join('\n\n')}\n\nLatest posts, then the best older ones:\n${listing.join('\n')}${earlier.map(e => `\n\nThey asked: ${e.q.slice(0, 500)}\nYou answered: ${e.a.slice(0, 1500)}`).join('')}\n\nThey ask now: ${q}`,
      {
        model: MODEL, system: CHAT, maxTokens: 1500, maxRounds: 3,
        tools: [{
          name: 'watch_video',
          description: 'Watch one video from the list and get back what is on screen and what is said. Use it only when the answer depends on what is inside a video: its hook, its format, why it worked. Never more than two in one answer.',
          parameters: { type: 'OBJECT', properties: { number: { type: 'INTEGER', description: 'The number in square brackets' } }, required: ['number'] },
        }],
        run: async ({ args }) => {
          const item = numbered[Number(args.number) - 1];
          if (!item?.post.video) return 'That post is not a video.';
          if (++watched > 2) return 'That is enough videos. Answer with what you have.';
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
    await spendMessage();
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

  // ── The link for Claude and Codex ────────────────────────────────────────────────────
  // Shown once. Only its hash is kept, so the table gives nobody access.
  async function newKey(): Promise<string> {
    const key = `chk_${[...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('')}`;
    must(await db.from('tracker_keys').upsert({ user_id: userId, hash: await hash(key), created_at: new Date().toISOString() }, { onConflict: 'user_id' }));
    return key;
  }
  async function deleteKey() {
    must(await db.from('tracker_keys').delete().eq('user_id', userId));
  }

  return { open, boards, board, accountsOf, newBoard, saveBoard, deleteBoard, add, remove, read, posts, plan, chat, clearChat, watchPost, newKey, deleteKey };
}

export const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

export const counts = (p: Post) => [p.views != null && `${shortNumber(p.views)} views`, p.likes != null && `${shortNumber(p.likes)} likes`, p.comments != null && `${shortNumber(p.comments)} comments`].filter(Boolean).join(', ');
const label = (a: Pick<Account, 'network' | 'handle' | 'name'>) => [shownHandle(a.network, a.handle), a.name && `(${a.name})`].filter(Boolean).join(' ');

// A table as text: what the model reads, and what Claude gets over MCP.
export function table(b: Board, accounts: Account[]): string {
  const rows = sortAccounts(accounts, b).map(a => {
    const cells = COLUMN_IDS.map(c => [c, cellText(a, c, b.period)] as const).filter(([, v]) => v !== '–')
      .map(([c, v]) => `${COLUMNS[c].label.toLowerCase()} ${v}`);
    const g = gain(a, b.period);
    if (g) cells.push(`followers ${signed(g.value) || '0'} since ${g.since}`);
    return `- ${NETWORKS[a.network].name} ${label(a)}: ${a.problem === 'private' ? 'private, posts not visible' : a.problem === 'not_found' ? 'not found' : cells.join(', ') || 'not read yet'}. ${profileUrl(a.network, a.handle)}`;
  });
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
- A video is worth watching only if the question is about what is inside it.
- Under 130 words unless they ask for more. Plain sentences and short "- " bullets. **Bold** at most two things. No headings, no tables, no long dashes, no closing offer to help.
- Write in the language of the question.`;

const WATCH = `Report what is in this video, in under 120 words: the first words said or shown, what is on screen in the first second, what happens after that and in what order, the format, and how it ends. Facts only, no praise and no advice.`;
