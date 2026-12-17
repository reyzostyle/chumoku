import { FUNCTIONS_URL, fetchWithRetry, getSessionToken } from './supabase';
import type { Account, Board, Exchange, Plan } from '../../supabase/functions/_shared/tracker-core.ts';

// The arithmetic lives beside the server code that uses the same numbers.
export * from '../../supabase/functions/_shared/tracker-core.ts';

export interface TrackerState {
  boards: Board[];
  accounts: Account[];
  chat: Exchange[];
  plan: Plan;
  apps: string[];   // let in over MCP
}

// Everything the page asks for goes through one function. The server words only
// the refusals a person can act on; anything else gets `fallback`.
export async function tracker<T = unknown>(action: string, body: object = {}, fallback = 'That did not work. Try again.', at = 'tracker'): Promise<T> {
  let res: Response;
  try {
    const token = await getSessionToken();
    // Run next to the database: one answer is several questions to it.
    res = await fetchWithRetry(`${FUNCTIONS_URL}/${at}?forceFunctionRegion=eu-west-1`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...body }),
    });
  } catch { throw new Error('No connection. Try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || fallback);
  return data as T;
}

// The platforms' own image links expire and many refuse to load on another
// site, so pictures go through a public resizer.
export const picture = (url: string, w: number, h = w) =>
  `https://images.weserv.nl/?w=${w * 2}&h=${h * 2}&fit=cover&output=webp&url=${encodeURIComponent(url)}`;
