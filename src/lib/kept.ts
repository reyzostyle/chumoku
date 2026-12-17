// The tables as they were last seen on this device, so the app opens with them
// and not with an empty page. Gone with signing out.
import type { TrackerState } from './tracker';

const KEY = 'chumoku_tables_1_';

export function keptTables(user: string): TrackerState | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY + user) ?? 'null');
    return Array.isArray(d?.boards) && Array.isArray(d.accounts) && Array.isArray(d.chat) && d.plan ? d : null;
  } catch { return null; }
}

export function keepTables(user: string, data: TrackerState): void {
  try { localStorage.setItem(KEY + user, JSON.stringify(data)); } catch { forgetTables(); }   // full, or private mode
}

export function forgetTables(): void {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(KEY)) localStorage.removeItem(k); } catch { /* private mode */ }
}
