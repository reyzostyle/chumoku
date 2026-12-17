import { supabase, getSessionToken } from './supabase';
import { callFunction } from './competitors';
import type { Account, Day, Post } from '../../supabase/functions/_shared/tracker-core.ts';

// The arithmetic lives beside the server code that uses the same numbers.
export * from '../../supabase/functions/_shared/tracker-core.ts';

// What the creator's own numbers say works, counted in writeRules: `times` is
// the middle result of the videos that follow it, `rest` of those that do not.
export interface Rule { text: string; posts: string[]; times: number; rest: number }

export interface TrackerData {
  accounts: Account[];
  posts: Post[];
  days: Day[];
  rules: Record<string, Rule[]>;
}

export async function loadTracker(userId: string): Promise<TrackerData> {
  const since = new Date(Date.now() - 31 * 86_400_000).toISOString().slice(0, 10);
  const [accounts, posts, days, rules] = await Promise.all([
    supabase.from('tracked_accounts').select('*').eq('user_id', userId).order('created_at'),
    supabase.from('tracked_posts').select('*').eq('user_id', userId).order('published_at', { ascending: false }).limit(1000),
    supabase.from('tracked_days').select('account_id, day, followers, views').eq('user_id', userId).gte('day', since).order('day'),
    supabase.from('tracker_rules').select('brand, rules').eq('user_id', userId),
  ]);
  const error = accounts.error ?? posts.error ?? days.error ?? rules.error;
  if (error) throw new Error(error.message);
  return {
    accounts: accounts.data as Account[],
    posts: posts.data as Post[],
    days: days.data as Day[],
    rules: Object.fromEntries((rules.data ?? []).map(r => [r.brand, r.rules as Rule[]])),
  };
}

export async function callTracker(body: Record<string, string>): Promise<void> {
  const token = await getSessionToken();
  if (!token) throw new Error('Not authenticated');
  const res = await callFunction('tracker', token, body);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
}
