import type { Account, TrackerState } from './tracker';

// What is new in Settings since it was last opened in this browser: the picture
// of the month, once a month, and awards passed while nobody was looking.

const KEY = 'chumoku_seen';
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
const monthOf = (now: Date) => `month ${now.getFullYear()}-${now.getMonth()}`;

// The table the month and the awards are about: the first one, unless they
// picked another. Competitors are not anybody's month.
const MINE = 'chumoku_mine';
export function mineOf(data: TrackerState) {
  let id: string | null = null;
  try { id = localStorage.getItem(MINE); } catch { /* private mode */ }
  const board = data.boards.find(b => b.id === id) ?? data.boards[0] ?? null;
  const accounts = (board?.accounts ?? []).map(x => data.accounts.find(a => a.id === x)).filter((a): a is Account => !!a);
  return { board, accounts, events: data.events.filter(e => accounts.some(a => a.id === e.account_id)) };
}
export const pickMine = (id: string) => { try { localStorage.setItem(MINE, id); } catch { /* private mode */ } };

export interface News { month: boolean; awards: boolean }
export function newsOf(data: TrackerState, now = new Date()): News {
  const { accounts, events } = mineOf(data);
  const done = new Set(seen());
  return {
    month: !done.has(monthOf(now)) && accounts.some(a => a.stats?.[30].posts),
    awards: events.some(e => e.fresh && e.kind !== 'hit' && !done.has(e.id) && now.getTime() - Date.parse(e.at) < 30 * 86_400_000),
  };
}
export function markSeen(data: TrackerState, now = new Date()) {
  const { accounts, events } = mineOf(data);
  const ids = [...(accounts.some(a => a.stats?.[30].posts) ? [monthOf(now)] : []), ...events.filter(e => e.fresh && e.kind !== 'hit').slice(0, 200).map(e => e.id)];
  try { localStorage.setItem(KEY, JSON.stringify([...new Set([...seen(), ...ids])].slice(-400))); } catch { /* private mode */ }
}
