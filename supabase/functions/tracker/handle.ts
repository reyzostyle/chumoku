import { corsHeaders } from '../_shared/http.ts';
import type { Run } from '../_shared/tracker.ts';
import { Refusal, trackerApi } from '../_shared/tracker-api.ts';

// The page's one endpoint: {action, ...}. What each action does is in
// _shared/tracker-api.ts; this only says who is asking.

// The browser may skip asking for permission before every request for a day.
const CORS = { ...corsHeaders({ methods: 'POST, OPTIONS' }), 'Access-Control-Max-Age': '86400' };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// deno-lint-ignore no-explicit-any
export async function handle(req: Request, db: any, run: Run): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: CORS });
  try {
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    // The signature is checked here, without a trip to the auth server.
    const { data } = token ? await db.auth.getClaims(token).catch(() => ({ data: null })) : { data: null };
    const user = data?.claims?.sub;
    if (!user || data.claims.role !== 'authenticated') return json({ error: 'Sign in again.' }, 401);
    const api = trackerApi(db, user, run);
    const b = await req.json().catch(() => ({}));
    switch (b.action) {
      case 'open': return json(await api.open());
      case 'board.new': return json(await api.newBoard(b.name));
      case 'board.save': await api.saveBoard(b.board, b); return json({});
      case 'board.delete': await api.deleteBoard(b.board); return json({});
      case 'add': return json(await api.add(b.board, Array.isArray(b.accounts) ? b.accounts : []));
      case 'remove': await api.remove(b.board, b.account); return json({});
      case 'read': return json(await api.read(b.account, !!b.force, b.period));
      case 'posts': return json(await api.posts(b.account));
      case 'chat': return json(await api.chat(b.question));
      case 'chat.clear': await api.clearChat(); return json({});
      case 'mcp.allow': return json({ code: await api.letIn(String(b.client), String(b.redirect), String(b.challenge)) });
      case 'beta': return json({ joined: await api.joinBeta(b.code) });
      case 'mcp.off': await api.disconnect(); return json({});
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    if (e instanceof Refusal) return json({ error: e.message }, e.status);
    console.error('[tracker]', e);
    // The page words its own failures; the provider's are not for reading.
    return json({ error: '' }, 500);
  }
}
