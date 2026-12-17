import { MARKS } from './marks';
import { NETWORKS, count, shortNumber, shown, signed, shownHandle, totals, picture, score, type Account, type Network, type Period } from './tracker';

// The pictures people share, drawn on a canvas: a week or a month of a table,
// and a milestone. The medal on the page is the same drawing at another size.

export const CARD = { w: 1080, h: 1350 };   // 4:5, the tallest a feed shows whole
const PAD = 88;
const INK = '#FAFAFA', MUTED = '#9D9D9E', GREEN = '#2BD97C', BG = '#0A0A0B';
type Ctx = CanvasRenderingContext2D;

const font = (size: number, weight = 500) => `${weight} ${size}px Geist, ui-sans-serif, system-ui, sans-serif`;
// Canvas draws with whatever is loaded at that moment, so ask for it first.
const fonts = () => Promise.all([document.fonts.load(font(40)), document.fonts.load(font(40, 600))]).catch(() => {});

function say(c: Ctx, text: string, x: number, y: number, size: number, o: { color?: string; weight?: number; align?: CanvasTextAlign; tight?: number } = {}) {
  c.font = font(size, o.weight);
  c.fillStyle = o.color ?? INK;
  c.textAlign = o.align ?? 'left';
  c.letterSpacing = `${(o.tight ?? (size > 60 ? -0.035 : -0.01)) * size}px`;
  c.fillText(text, x, y);
  return c.measureText(text).width;
}
function fit(c: Ctx, text: string, width: number): string {
  if (c.measureText(text).width <= width) return text;
  let t = text;
  while (t && c.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
function twoLines(c: Ctx, text: string, width: number): string[] {
  const words = text.split(' ');
  let line = '';
  while (words.length && c.measureText(`${line} ${words[0]}`.trim()).width <= width) line = `${line} ${words.shift()}`.trim();
  if (!line) return [fit(c, text, width)];
  return words.length ? [line, fit(c, words.join(' '), width)] : [line];
}

export function mark(c: Ctx, network: Network, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(size / 24, size / 24);
  c.fillStyle = c.strokeStyle = color;
  if (network === 'instagram') {
    c.lineWidth = 2;
    c.beginPath(); c.roundRect(3, 3, 18, 18, 5); c.stroke();
    c.beginPath(); c.arc(12, 12, 4, 0, 7); c.stroke();
    c.beginPath(); c.arc(17.2, 6.8, 1.1, 0, 7); c.fill();
  } else c.fill(new Path2D(MARKS[network]));
  c.restore();
}

// Pictures come through the resizer, which allows drawing them; one that does
// not arrive leaves its place empty.
const load = (url: string | null | undefined, w: number, h = w) => new Promise<HTMLImageElement | null>(ok => {
  if (!url) return ok(null);
  const i = new Image();
  i.crossOrigin = 'anonymous';
  i.onload = () => ok(i);
  i.onerror = () => ok(null);
  setTimeout(() => ok(null), 6000);
  i.src = picture(url, w / 2, h / 2);
});
function put(c: Ctx, image: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  c.drawImage(image, x, y, w, h);
  c.restore();
}

// ── Medals ───────────────────────────────────────────────────────────────────
// Light, middle and dark of each metal, from a hundred to a million and up.
const METALS: [number, [string, string, string]][] = [
  [1e6, ['#FFFFFF', '#B9C6E8', '#5E6A94']],
  [1e5, ['#FFEDB0', '#DDAF45', '#7A5412']],
  [1e4, ['#FFFFFF', '#B4B8BF', '#5B6068']],
  [1e3, ['#FFD9BD', '#C07F55', '#63371C']],
  [0, ['#A3A6AD', '#5C5F66', '#2C2E33']],
];
export function medal(c: Ctx, x: number, y: number, r: number, n: number, word: string, network: Network | null) {
  const [light, mid, dark] = METALS.find(m => n >= m[0])![1];
  const ring = (radius: number, turn: number) => {
    const g = c.createConicGradient(turn, x, y);
    [light, mid, dark, mid, light, mid, dark, mid, light].forEach((s, i) => g.addColorStop(i / 8, s));
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, radius, 0, 7); c.fill();
  };
  ring(r, -0.9);
  // A milled edge.
  c.strokeStyle = 'rgba(0,0,0,0.28)';
  c.lineWidth = r * 0.012;
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93);
    c.lineTo(x + Math.cos(a) * r * 0.985, y + Math.sin(a) * r * 0.985);
    c.stroke();
  }
  c.fillStyle = dark;
  c.beginPath(); c.arc(x, y, r * 0.9, 0, 7); c.fill();
  const face = c.createLinearGradient(x - r * 0.6, y - r * 0.8, x + r * 0.6, y + r * 0.8);
  face.addColorStop(0, light); face.addColorStop(0.45, mid); face.addColorStop(1, dark);
  c.fillStyle = face;
  c.beginPath(); c.arc(x, y, r * 0.87, 0, 7); c.fill();

  // Struck into the metal: a light lower edge under dark ink.
  const ink = n < 1000 ? '#0E0F11' : 'rgba(20,14,8,0.86)', edge = 'rgba(255,255,255,0.35)';
  const text = shortNumber(n);
  const size = r * (text.length > 4 ? 0.5 : text.length > 3 ? 0.58 : 0.66);
  for (const [dy, color] of [[r * 0.012, edge], [0, ink]] as const) {
    if (network) mark(c, network, x - r * 0.12, y - r * 0.62 + dy, r * 0.24, color);
    say(c, text, x, y + size * 0.36 + dy, size, { color, weight: 600, align: 'center', tight: -0.04 });
    say(c, word, x, y + r * 0.56 + dy, r * 0.15, { color, weight: 600, align: 'center', tight: 0.01 });
  }
}

// ── The pictures ─────────────────────────────────────────────────────────────
function ground(canvas: HTMLCanvasElement): Ctx {
  canvas.width = CARD.w;
  canvas.height = CARD.h;
  const c = canvas.getContext('2d')!;
  c.fillStyle = BG;
  c.fillRect(0, 0, CARD.w, CARD.h);
  const g = c.createRadialGradient(CARD.w / 2, -200, 0, CARD.w / 2, -200, 1100);
  g.addColorStop(0, 'rgba(255,255,255,0.09)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, CARD.w, CARD.h);
  return c;
}
function sign(c: Ctx) {
  say(c, 'CHUMOKU', PAD, CARD.h - PAD, 26, { weight: 600, tight: 0.12 });
  say(c, 'chumoku.co', CARD.w - PAD, CARD.h - PAD, 26, { color: MUTED, align: 'right' });
}
const day = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export async function drawRecap(canvas: HTMLCanvasElement, name: string, accounts: Account[], period: Period, until = Date.now()) {
  const t = totals(accounts, period);
  const face = accounts.find(a => a.avatar);
  const [, avatar, thumb] = await Promise.all([fonts(), load(face?.avatar, 176), load(t.top?.post.thumb, 300, 400)]);
  const c = ground(canvas);
  const right = CARD.w - PAD, width = right - PAD;

  if (avatar) put(c, avatar, PAD, PAD, 88, 88, 44);
  c.font = font(40);
  say(c, fit(c, name, width - 420), PAD + (avatar ? 112 : 0), PAD + 58, 40);
  say(c, `${day(until - period * 86_400_000)} to ${day(until)}`, right, PAD + 57, 32, { color: MUTED, align: 'right' });

  // With no best post to show, the numbers sit lower instead of over a gap.
  c.save();
  if (!t.top) c.translate(0, 130);
  // Views lead where there are any: they are what the week was, and followers
  // are what it is all worth.
  const views = !!t.views.value;
  const big = views ? shown(t.views) : shown(t.followers);
  say(c, big, PAD - 8, 478, 250, { tight: -0.05 });
  say(c, views ? `views in ${period} days` : 'followers', PAD, 556, 40, { color: MUTED });

  const stats = [
    { label: 'Followers', value: shown(t.followers), more: t.gained ? signed(t.gained) : '' },
    { label: 'Likes', value: shown(t.likes), more: '' },
    { label: 'Posts', value: shown(t.posts), more: '' },
  ];
  c.fillStyle = 'rgba(255,255,255,0.1)';
  c.fillRect(PAD, 640, width, 2);
  stats.forEach((s, i) => {
    const x = PAD + (width / 3) * i;
    say(c, s.label, x, 712, 30, { color: MUTED });
    const w = say(c, s.value, x, 786, 64);
    if (s.more) say(c, s.more, x + w + 14, 786, 32, { color: GREEN });
  });

  let y = 862;
  if (t.top) {
    c.fillStyle = '#161617';
    c.beginPath(); c.roundRect(PAD, y, width, 240, 40); c.fill();
    const left = PAD + (thumb ? 196 : 40);
    if (thumb) put(c, thumb, PAD + 28, y + 28, 138, 184, 20);
    say(c, 'Best post', left, y + 66, 28, { color: MUTED });
    c.font = font(36);
    twoLines(c, t.top.post.title || 'Untitled', right - 40 - left).forEach((l, i) => say(c, l, left, y + 116 + i * 44, 36));
    const { post, account } = t.top, usual = account.stats?.usual;
    const times = post.views != null && usual ? post.views / usual : 0;
    say(c, `${count(score(post))} ${post.views != null ? 'views' : 'likes'}${times >= 1.5 ? `, ${times >= 10 ? Math.round(times) : times.toFixed(1).replace(/\.0$/, '')}x the usual` : ''}`, left, y + 208, 30, { color: times >= 1.5 ? GREEN : MUTED });
    y += 240;
  }

  // Where those followers are, biggest first, as many as one line holds.
  let x = PAD;
  for (const a of [...accounts].filter(a => a.followers != null).sort((p, q) => q.followers! - p.followers!)) {
    c.font = font(32);
    const text = count(a.followers!), w = 34 + 12 + c.measureText(text).width;
    if (x + w > right) break;
    mark(c, a.network, x, y + 56, 34, MUTED);
    say(c, text, x + 46, y + 85, 32);
    x += w + 44;
  }
  c.restore();
  sign(c);
}

export interface Award { n: number; word: 'followers' | 'views'; account: Account | null; title?: string; at: string }

export async function drawAward(canvas: HTMLCanvasElement, a: Award) {
  await fonts();
  const c = ground(canvas);
  const x = CARD.w / 2;
  medal(c, x, 520, 300, a.n, a.word, a.account?.network ?? null);
  say(c, `${shortNumber(a.n)} ${a.word}`, x, 990, 96, { align: 'center' });
  const who = a.account ? `${shownHandle(a.account.network, a.account.handle) || a.account.name} on ${NETWORKS[a.account.network].name}` : 'across every account';
  c.font = font(40);
  say(c, fit(c, who, CARD.w - 2 * PAD), x, 1062, 40, { color: MUTED, align: 'center' });
  if (a.title) { c.font = font(32); say(c, fit(c, a.title, CARD.w - 2 * PAD), x, 1124, 32, { color: MUTED, align: 'center' }); }
  sign(c);
}
