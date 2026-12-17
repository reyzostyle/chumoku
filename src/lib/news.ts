import type { Award } from './cards';
import { NETWORKS, shortNumber, shownHandle, type Account, type Period, type TrackerEvent } from './tracker';

// The one line above a table: the newest thing worth knowing that has not been
// dismissed in this browser. A mark passed first, then a post taking off, then
// the week or month that has just ended.

export interface News { text: string; award?: Award; recap?: Period; seen: () => void }

const KEY = 'chumoku_seen';
const seen = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } };
const see = (id: string) => { try { localStorage.setItem(KEY, JSON.stringify([...seen().filter(x => x !== id), id].slice(-200))); } catch { /* private mode */ } };

export function newsOf(accounts: Account[], events: TrackerEvent[], now = new Date()): News | null {
  const done = new Set(seen());
  const recent = events.filter(e => e.fresh && !done.has(e.id) && now.getTime() - Date.parse(e.at) < 14 * 86_400_000);
  for (const kind of ['followers', 'views', 'hit'] as const) {
    const e = recent.find(x => x.kind === kind && accounts.some(a => a.id === x.account_id));
    if (!e) continue;
    const a = accounts.find(x => x.id === e.account_id)!;
    const who = `${shownHandle(a.network, a.handle) || a.name} on ${NETWORKS[a.network].name}`;
    const title = e.post?.title ? `"${e.post.title.length > 50 ? `${e.post.title.slice(0, 50).trimEnd()}…` : e.post.title}"` : 'A post';
    if (kind === 'hit') return { text: `${title} is doing ${e.n}x the usual, ${who}`, recap: 7, seen: () => see(e.id) };
    return {
      text: kind === 'followers' ? `${who} passed ${shortNumber(e.n)} followers` : `${title} passed ${shortNumber(e.n)} views, ${who}`,
      award: { n: e.n, word: kind, account: a, title: e.post?.title, at: e.at }, seen: () => see(e.id),
    };
  }
  if (!accounts.some(a => a.stats?.[30].posts)) return null;
  // The first visit of a month, and of a week.
  const month = `month ${now.getFullYear()}-${now.getMonth()}`;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const week = `week ${monday.getFullYear()}-${monday.getMonth()}-${monday.getDate()}`;
  if (!done.has(month)) return { text: 'Your month is ready', recap: 30, seen: () => { see(month); see(week); } };
  if (!done.has(week) && accounts.some(a => a.stats?.[7].posts)) return { text: 'Your week is ready', recap: 7, seen: () => see(week) };
  return null;
}
