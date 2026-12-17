import type { Run } from '../_shared/tracker.ts';
import { Refusal, hash, table, targetsFrom, trackerApi } from '../_shared/tracker-api.ts';
import { shortNumber, type Board } from '../_shared/tracker-core.ts';

// The tracker for Claude and any other MCP client: streamable HTTP, one JSON
// answer per request, no session. The personal link carries the key
// (chumoku.co/mcp/chk_...), so adding it is pasting one address; clients that
// can send a header may use Authorization instead.

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': '*' };
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const text = (description: string) => ({ type: 'string', description });
const BOARD = text('Board name. Leave out for the first board.');
const tool = (name: string, title: string, description: string, properties: Record<string, unknown>, required: string[], hints: Record<string, boolean>) =>
  ({ name, title, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, annotations: { title, openWorldHint: false, ...hints } });

const TOOLS = [
  tool('get_boards', 'Get boards', 'Every board with its accounts and their numbers: followers, views, usual views per post, likes, engagement, growth. Start here. Boards hold the person\'s own accounts or accounts they watch.', {}, [], { readOnlyHint: true }),
  tool('get_posts', 'Get posts', 'The latest posts of one tracked account with views, likes, comments, dates and links.', { account: text('The account\'s link or @handle as shown by get_boards'), limit: { type: 'integer', description: 'How many, 20 by default, 60 at most' } }, ['account'], { readOnlyHint: true }),
  tool('refresh', 'Refresh numbers', 'Read fresh numbers for every account on a board. Opening a board already does this twice a day, so use it only when asked for the latest.', { board: BOARD }, [], { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true }),
  tool('track_accounts', 'Track accounts', 'Add public accounts to a board by their profile links. Works for YouTube, TikTok, Instagram, X, Threads, Facebook, LinkedIn, Twitch, Telegram, Reddit, Bluesky, Pinterest, Snapchat, Spotify, SoundCloud, GitHub and Truth Social.', { links: text('One or more profile links, separated by spaces'), board: text('Board name. A board that does not exist is created. Leave out for the first board.') }, ['links'], { readOnlyHint: false, destructiveHint: false, openWorldHint: true }),
  tool('untrack_account', 'Stop tracking', 'Take an account off a board.', { account: text('The account\'s link or @handle'), board: BOARD }, ['account'], { readOnlyHint: false, destructiveHint: true }),
  tool('get_notes', 'Get notes', 'The person\'s saved notes and ideas, newest first.', {}, [], { readOnlyHint: true }),
  tool('save_note', 'Save a note', 'Save a note or an idea to their tracker.', { text: text('The note'), url: text('A link it belongs to, if any') }, ['text'], { readOnlyHint: false, destructiveHint: false }),
];

// deno-lint-ignore no-explicit-any
async function use(api: ReturnType<typeof trackerApi>, name: string, a: any): Promise<string> {
  const pick = (list: Board[], wanted: unknown) => {
    if (!wanted) return list[0];
    return list.find(b => b.name.toLowerCase() === String(wanted).trim().toLowerCase());
  };
  const find = async (wanted: unknown, only?: Board) => {
    const s = String(wanted ?? '').trim().toLowerCase();
    const bare = s.replace(/^@/, '');
    const link = targetsFrom(s)[0];
    for (const b of only ? [only] : await api.boards()) {
      const hit = (await api.accountsOf(b)).find(x => link
        ? x.network === link.network && x.handle.toLowerCase() === link.handle.toLowerCase()
        : x.handle.toLowerCase() === bare || x.handle.toLowerCase().endsWith(`/${bare}`));
      if (hit) return hit;
    }
    throw new Refusal(`${String(wanted)} is not on ${only ? 'that board' : 'any board'}.`);
  };
  const named = async (wanted: unknown) => {
    const list = await api.boards();
    const b = pick(list, wanted);
    if (!b) throw new Refusal(list.length ? `No such board. There are: ${list.map(x => x.name).join(', ')}.` : 'There are no boards yet.');
    return b;
  };
  switch (name) {
    case 'get_boards': {
      const { boards } = await api.open();
      const out = [];
      for (const b of boards) out.push(b.accounts.length ? table(b, await api.accountsOf(b)) : `Board "${b.name}" is empty.`);
      return out.join('\n\n');
    }
    case 'get_posts': {
      const account = await find(a.account);
      const list = (await api.posts(account.id)).slice(0, Math.min(60, Math.max(1, Number(a.limit) || 20)));
      return list.map(p => `- ${p.at.slice(0, 10)}: ${[p.views != null && `${shortNumber(p.views)} views`, p.likes != null && `${shortNumber(p.likes)} likes`, p.comments != null && `${shortNumber(p.comments)} comments`].filter(Boolean).join(', ')}. ${p.title || 'Untitled'} ${p.url}`).join('\n')
        || (account.problem === 'private' ? 'The account is private, so its posts are not visible.' : 'No posts visible.');
    }
    case 'refresh': {
      const b = await named(a.board);
      const done = await Promise.allSettled(b.accounts.map(id => api.read(id, true)));
      const failed = done.filter(d => d.status === 'rejected').length;
      return `${table(b, await api.accountsOf(b))}${failed ? `\n\n${failed} could not be read right now and show older numbers.` : ''}`;
    }
    case 'track_accounts': {
      const targets = targetsFrom(String(a.links ?? ''));
      if (!targets.length) throw new Refusal('No profile links in that. Each one should look like tiktok.com/@name.');
      const b = pick(await api.boards(), a.board) ?? await api.newBoard(a.board || 'My accounts');
      const added = await api.add(b.id, targets);
      await Promise.allSettled(added.map(x => api.read(x.id)));
      return table(await api.board(b.id), await api.accountsOf(await api.board(b.id)));
    }
    case 'untrack_account': {
      const b = await named(a.board);
      const account = await find(a.account, b);
      await api.remove(b.id, account.id);
      return `Taken off "${b.name}".`;
    }
    case 'get_notes': return (await api.listNotes()).map(n => `- ${n.created_at.slice(0, 10)}: ${n.text}${n.url ? ` ${n.url}` : ''}`).join('\n') || 'No notes yet.';
    case 'save_note': await api.saveNote({ text: a.text, url: a.url }); return 'Saved.';
  }
  throw new Refusal(`Unknown tool: ${name}`);
}

// deno-lint-ignore no-explicit-any
export async function handle(req: Request, db: any, run: Run): Promise<Response> {
  const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply({ error: 'This address is for an MCP client. Paste it into Claude as a connector.' }, 405);

  // deno-lint-ignore no-explicit-any
  const m: any = await req.json().catch(() => null);
  const rpc = (body: Record<string, unknown>, status = 200) => reply({ jsonrpc: '2.0', id: m?.id ?? null, ...body }, status);
  if (!m || typeof m.method !== 'string') return rpc({ error: { code: -32600, message: 'Invalid request' } }, 400);

  const url = new URL(req.url);
  const key = url.searchParams.get('key') ?? req.headers.get('Authorization')?.replace(/^Bearer /i, '') ?? '';
  const owner = key.startsWith('chk_') ? (await db.from('tracker_keys').select('user_id').eq('hash', await hash(key)).maybeSingle()).data : null;
  if (!owner) return rpc({ error: { code: -32001, message: 'This link no longer works. Make a new one in Chumoku settings.' } }, 403);

  if (m.id === undefined) return reply(null, 202);   // a notification wants no answer
  switch (m.method) {
    case 'initialize': return rpc({ result: {
      protocolVersion: PROTOCOLS.includes(m.params?.protocolVersion) ? m.params.protocolVersion : PROTOCOLS[0],
      capabilities: { tools: {} }, serverInfo: { name: 'chumoku', title: 'Chumoku', version: '1.0.0' },
      instructions: 'Chumoku tracks public social accounts on boards. Begin with get_boards, then get_posts for the accounts that matter. Judge a post against that account\'s usual views.',
    } });
    case 'ping': return rpc({ result: {} });
    case 'tools/list': return rpc({ result: { tools: TOOLS } });
    case 'tools/call': {
      try {
        const out = await use(trackerApi(db, owner.user_id, run), String(m.params?.name), m.params?.arguments ?? {});
        return rpc({ result: { content: [{ type: 'text', text: out }] } });
      } catch (e) {
        if (!(e instanceof Refusal)) console.error('[mcp]', m.params?.name, e);
        return rpc({ result: { isError: true, content: [{ type: 'text', text: e instanceof Refusal ? e.message : 'That did not work. Try again in a minute.' }] } });
      }
    }
  }
  return rpc({ error: { code: -32601, message: 'Method not found' } });
}
