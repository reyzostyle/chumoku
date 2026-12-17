import { NETWORKS, type Account, type Network } from './tracker';

// The accounts on the landing page. Every number in them is made up. The page says so under the table.
const DAY = 86_400_000;
const day = (back: number) => new Date(Date.now() - back * DAY).toISOString().slice(0, 10);

function make(network: Network, followers: number, won: number, views: number, by: number, usual: number, likes: number, posts: number, shape: number[]): Account {
  const all = shape.reduce((a, b) => a + b, 0), week = shape.slice(-7), part = week.reduce((a, b) => a + b, 0) / all;
  // The year before that month: the same habits, smaller numbers.
  let seed = posts * 7919;
  const dice = () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;
  const start = shape.slice(0, 12).reduce((a, b) => a + b, 0) / 12;
  const days = [...Array.from({ length: 700 }, (_, i) => {
    const back = 729 - i, size = start * (0.14 + 0.86 * Math.exp(-(back - 30) / 170));
    return dice() > posts / 34 ? 0 : size * (0.3 + dice() * (dice() > 0.94 ? 9 : 1.7));
  }), ...shape].map(x => Math.round((x / all) * views));
  const long = (n: number) => {
    const of = (from: number, to: number) => { const d = days.slice(730 - from, 730 - to); return { views: d.reduce((a, b) => a + b, 0), posts: d.filter(Boolean).length }; };
    const a = of(n, 0), b = of(Math.min(730, 2 * n), n), l = Math.round((a.views * likes) / views);
    return { ...a, likes: l, comments: Math.round(l / 18), partial: false, vs: { views: [a.views, b.views], likes: [l, Math.round((b.views * likes) / views)], comments: [l, l], posts: [a.posts, b.posts] } as never };
  };
  const window = (share: number, n: number) => {
    const v = Math.round(views * share), l = Math.round(likes * share);
    return { views: v, likes: l, comments: Math.round(l / 18), posts: n, partial: false, vs: { views: [v, v / (1 + by)], likes: [l, l / (1 + by * 0.8)], comments: [l, l], posts: [n, Math.round(n * 0.85)] } as never };
  };
  return {
    id: network, network, handle: 'yourname', name: NETWORKS[network].name, avatar: '/shorts/avatar.webp', followers, problem: null,
    stats: {
      7: window(part, week.filter(Boolean).length), 30: window(1, posts), 90: long(90), 180: long(180), 365: long(365), covers: null, usual, last: new Date(Date.now() - 5 * 3_600_000).toISOString(),
      daily: Object.fromEntries(days.slice(-366).map((v, i) => [day(365 - i), [v, v ? 1 : 0]])),
    },
    synced_at: new Date().toISOString(),
    days: [[day(364), Math.round(followers - won * 4.6), 0], [day(179), Math.round(followers - won * 3.1), 0], [day(89), Math.round(followers - won * 2), 0], [day(29), followers - won, 0], [day(6), followers - Math.round(won * 0.4), 0], [day(0), followers, 0]],
  };
}

export const SAMPLE: Account[] = [
  make('tiktok', 48_200, 5_940, 1_240_000, 0.64, 21_400, 96_000, 24, [2, 3, 2, 0, 4, 3, 2, 5, 3, 0, 4, 6, 3, 4, 2, 0, 5, 7, 4, 3, 6, 0, 9, 26, 14, 8, 6, 0, 11, 7]),
  make('youtube', 12_400, 1_310, 486_000, 1.12, 9_800, 21_000, 18, [1, 0, 2, 1, 0, 2, 3, 0, 2, 1, 0, 3, 4, 2, 0, 3, 2, 0, 4, 5, 0, 6, 8, 18, 9, 0, 7, 5, 8, 4]),
  make('instagram', 8_930, -42, 142_000, -0.18, 6_200, 7_400, 21, [5, 6, 4, 7, 3, 0, 6, 5, 4, 0, 5, 3, 4, 6, 2, 3, 0, 4, 3, 2, 3, 0, 4, 5, 2, 3, 2, 0, 2, 1]),
  make('x', 2_180, 164, 61_000, 0.09, 1_900, 1_850, 30, [1, 2, 1, 1, 3, 2, 1, 2, 1, 4, 2, 1, 1, 2, 3, 1, 2, 1, 2, 5, 2, 1, 3, 6, 2, 1, 2, 3, 2, 2]),
];
