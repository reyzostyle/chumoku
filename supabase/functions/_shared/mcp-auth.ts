// Who may ask to be let in over MCP, with no network or database in it: the
// server and the /connect page both import this file.
//
// Any app can introduce itself (that is how MCP works), so its own word for who
// it is counts for nothing. What counts is where the answer is sent: only to the
// apps named here, or to a program on the person's own computer.

const HOSTS: Record<string, string> = { 'claude.ai': 'Claude', 'claude.com': 'Claude', 'chatgpt.com': 'ChatGPT' };
const LOCAL = ['127.0.0.1', 'localhost', '[::1]'];

const encode = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const decode = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

// A program on this computer picks a free port each time, so its port is not
// part of its address.
function place(uri: string): { key: string; app: string | null } | null {
  let u: URL;
  try { u = new URL(uri); } catch { return null; }
  if (u.username || u.password || u.hash) return null;
  if (u.protocol === 'http:' && LOCAL.includes(u.hostname)) return { key: `${u.hostname}${u.pathname}`, app: null };
  if (u.protocol === 'cursor:' && u.host === 'anysphere.cursor-mcp') return { key: u.href, app: 'Cursor' };
  return u.protocol === 'https:' && !u.port && HOSTS[u.hostname] ? { key: u.href, app: HOSTS[u.hostname] } : null;
}

// The introduction is kept in the id itself, so nothing is stored for an app
// that never comes back.
export function register(name: unknown, uris: unknown): { id: string; uris: string[] } | null {
  const ok = (Array.isArray(uris) ? uris : []).filter((u): u is string => typeof u === 'string' && u.length < 300 && !!place(u)).slice(0, 5);
  const called = String(name ?? '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 40);
  return ok.length ? { id: encode(JSON.stringify([called, ok])), uris: ok } : null;
}

// What to call the app asking, or null when it may not be let in.
export function appOf(client: string, redirect: string): string | null {
  const to = place(redirect);
  if (!to || client.length > 4000) return null;
  try {
    const [name, uris] = JSON.parse(decode(client)) as [string, string[]];
    if (!uris.some(u => place(u)?.key === to.key)) return null;
    // "Claude Code (chumoku)" and the like: the program's own name is enough.
    return to.app ?? ((/^(claude code|codex|cursor)/i.exec(name)?.[0] || name) || 'An app on this computer');
  } catch { return null; }
}

export const challengeOf = async (verifier: string) =>
  btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
