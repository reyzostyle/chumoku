import { challengeOf, register } from '../_shared/mcp-auth.ts';
import { hash, secret } from '../_shared/tracker-api.ts';

// Signing in over MCP, which is OAuth 2.1 for apps that keep no secret: the app
// finds the addresses (RFC 9728, 8414), introduces itself (7591), sends the
// person to /connect, and trades the code it gets back for a token, proving with
// PKCE that it is the one who asked. Tokens last until the person disconnects.

export const SITE = Deno.env.get('SITE') ?? 'https://chumoku.co';
const CODE_MS = 10 * 60_000;

export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Access-Control-Expose-Headers': 'WWW-Authenticate' };
const json = (body: unknown, status = 200, more: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...more } });

// Answers the addresses under /oauth/, or null for everything else.
// deno-lint-ignore no-explicit-any
export async function auth(req: Request, db: any): Promise<Response | null> {
  const at = new URL(req.url).pathname.split('/oauth/')[1];
  if (at === undefined) return null;
  if (at === 'resource') return json({ resource: `${SITE}/mcp`, resource_name: 'Chumoku', authorization_servers: [SITE], bearer_methods_supported: ['header'] });
  if (at === 'server') {
    return json({
      issuer: SITE, authorization_endpoint: `${SITE}/connect`, token_endpoint: `${SITE}/oauth/token`, registration_endpoint: `${SITE}/oauth/register`,
      response_types_supported: ['code'], grant_types_supported: ['authorization_code'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'],
    });
  }
  if (req.method !== 'POST') return json({ error: 'invalid_request' }, 405);
  if (at === 'register') {
    const b = await req.json().catch(() => ({}));
    const made = register(b?.client_name, b?.redirect_uris);
    if (!made) return json({ error: 'invalid_redirect_uri', error_description: 'Chumoku does not know this app. Write to support@chumoku.co to have it added.' }, 400);
    return json({
      client_id: made.id, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: b.client_name, redirect_uris: made.uris,
      grant_types: ['authorization_code'], response_types: ['code'], token_endpoint_auth_method: 'none',
    }, 201);
  }
  if (at === 'token') {
    const f = new URLSearchParams(await req.text()), no = (error: string) => json({ error }, 400);
    if (f.get('grant_type') !== 'authorization_code') return no('unsupported_grant_type');
    if (!f.get('code')?.startsWith('chc_')) return no('invalid_grant');
    const code = await hash(f.get('code')!);
    // Taken off the table first, so a code works once whatever happens next.
    const { data: row, error } = await db.from('tracker_tokens').delete().eq('hash', code).select('*').maybeSingle();
    if (error) { console.error('[mcp] token', error.message); return json({ error: 'server_error' }, 500); }
    if (!row?.challenge || Date.now() - Date.parse(row.created_at) > CODE_MS) return no('invalid_grant');
    if (row.redirect !== f.get('redirect_uri') || row.client !== await hash(f.get('client_id') ?? '') || row.challenge !== await challengeOf(f.get('code_verifier') ?? '')) return no('invalid_grant');
    const token = secret('cht');
    const saved = await db.from('tracker_tokens').insert({ hash: await hash(token), user_id: row.user_id, app: row.app, client: row.client });
    if (saved.error) { console.error('[mcp] token', saved.error.message); return json({ error: 'server_error' }, 500); }
    return json({ access_token: token, token_type: 'Bearer' });
  }
  return json({ error: 'invalid_request' }, 404);
}

// deno-lint-ignore no-explicit-any
export async function ownerOf(req: Request, db: any): Promise<string | null> {
  const token = req.headers.get('Authorization')?.match(/^Bearer (cht_\w+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await db.from('tracker_tokens').select('user_id, challenge').eq('hash', await hash(token)).maybeSingle();
  if (error) throw new Error(error.message);
  return data && !data.challenge ? data.user_id : null;
}

// What an app without a token hears, and how it learns where to get one.
export const wantsToken = () =>
  json({ error: 'unauthorized' }, 401, { 'WWW-Authenticate': `Bearer resource_metadata="${SITE}/.well-known/oauth-protected-resource/mcp"` });
