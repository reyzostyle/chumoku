import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshOutlineIcon as Loader2, ArrowRightUpOutlineIcon as ArrowUpRight, AddCircleOutlineIcon as Add } from '@solar-icons/react';
import { useAuth } from '../contexts/AuthContext';
import { formatViews } from '../lib/competitors';
import {
  NETWORKS, NETWORK_NAMES, callTracker, loadTracker, moves, pieces, timesUsual, usuals,
  type Account, type Day, type Move, type Network, type Piece, type Post, type Rule, type TrackerData,
} from '../lib/tracker';
import { Button, Collapse, Loading, Page, PageHead, Panel, Section, Seg } from './Page';
import { Instagram, TikTok, Twitter, Youtube } from './BrandIcons';

// Every account in one place (2026-12-17). Three things here are not on any of
// the platforms themselves: the same video side by side wherever it was posted,
// what to do about it, and what this creator's own numbers say works.

const ICONS: Record<Network, typeof Youtube> = { youtube: Youtube, tiktok: TikTok, instagram: Instagram, x: Twitter };
const HINTS: Record<Network, string> = { youtube: 'youtube.com/@name', tiktok: 'tiktok.com/@name', instagram: 'instagram.com/name', x: 'x.com/name' };
const WORKED = 1.5;
const PAGE = 20;

const times = (n: number) => `${n >= 10 ? Math.round(n) : n.toFixed(1).replace(/\.0$/, '')}x`;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function TrackerPage() {
  const { user } = useAuth();
  const [data, setData] = useState<TrackerData | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!user) return;
    try { setData(await loadTracker(user.id)); setError(''); } catch { setError('Could not load your numbers. Try again.'); }
  }, [user]);
  useEffect(() => { load(); }, [load]);

  if (!data) return <Page>{error ? <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{error}</p> : <Loading rows={5} />}</Page>;
  return <TrackerView data={data} onCall={async body => { await callTracker(body); await load(); }} />;
}

export function TrackerView({ data, onCall }: { data: TrackerData; onCall: (body: Record<string, string>) => Promise<void> }) {
  const brands = useMemo(() => [...new Set(data.accounts.map(a => a.brand))], [data.accounts]);
  const [picked, setPicked] = useState<string | null>(null);
  const brand = picked && brands.includes(picked) ? picked : brands[0] ?? '';
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const accounts = useMemo(() => data.accounts.filter(a => a.brand === brand), [data.accounts, brand]);
  const mine = useMemo(() => {
    const ids = new Set(accounts.map(a => a.id));
    return { posts: data.posts.filter(p => ids.has(p.account_id)), days: data.days.filter(d => ids.has(d.account_id)) };
  }, [data, accounts]);
  const all = useMemo(() => pieces(mine.posts), [mine.posts]);
  const usual = useMemo(() => usuals(mine.posts), [mine.posts]);
  const next = useMemo(() => moves(accounts, mine.posts).slice(0, 3), [accounts, mine.posts]);
  const rules = data.rules[brand] ?? [];

  const refresh = async () => {
    setRefreshing(true);
    setError('');
    try { await onCall({ action: 'refresh' }); } catch { setError('Could not refresh. Try again.'); } finally { setRefreshing(false); }
  };

  if (!accounts.length) {
    return <Page><PageHead title="Tracker" /><Panel><AddAccount onCall={onCall} hint="Paste a profile link" /></Panel></Page>;
  }

  return (
    <Page>
      <PageHead
        title="Tracker"
        action={
          <div className="flex items-center gap-2">
            {brands.length > 1 && <Seg options={brands.map(b => ({ id: b, label: b }))} value={brand} onChange={setPicked} />}
            <Button variant="ghost" size="sm" onClick={refresh} disabled={refreshing}>
              {refreshing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {refreshing ? 'Refreshing' : 'Refresh'}
            </Button>
          </div>
        }
      />
      {error && <p className="text-sm mb-4" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}

      <Accounts key={brand} accounts={accounts} days={mine.days} brand={brand} onCall={onCall} />
      <Growth days={mine.days} />

      {next.length > 0 && (
        <Section label="Do next">
          <div className="row-list">{next.map(m => <MoveRow key={m.kind + m.piece.key} move={m} />)}</div>
        </Section>
      )}

      {rules.length > 0 && (
        <Section label="What works for you">
          <div className="row-list">{rules.map(r => <RuleRow key={r.text} rule={r} all={all} />)}</div>
        </Section>
      )}

      <Posts key={`posts-${brand}`} all={all} networks={NETWORKS.filter(n => mine.posts.some(p => p.network === n))} usual={usual} />
    </Page>
  );
}

// ── Accounts ─────────────────────────────────────────────────────────────────
function Accounts({ accounts, days, brand, onCall }: {
  accounts: Account[]; days: Day[]; brand: string; onCall: (body: Record<string, string>) => Promise<void>;
}) {
  const [adding, setAdding] = useState<Network | null>(null);
  return (
    <Panel padded={false}>
      <div className="tracker-accounts">
        {NETWORKS.map(n => {
          const Icon = ICONS[n];
          const account = accounts.find(a => a.network === n);
          const gained = account ? followersGained(days, account.id) : null;
          const body = (
            <>
              <span className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--text-muted)' }}>
                <Icon className="w-3.5 h-3.5" /> {NETWORK_NAMES[n]}
              </span>
              {account ? (
                <span className="flex items-baseline gap-2 mt-2">
                  <span className="text-[26px] leading-none font-medium tracking-tight tabular-nums" style={{ color: 'var(--text)' }}>
                    {formatViews(account.followers)}
                  </span>
                  {account.problem === 'private'
                    ? <span className="text-[13px]" style={{ color: 'var(--text-muted)' }}>private</span>
                    : gained ? <span className="text-[13px] tabular-nums" style={{ color: gained > 0 ? 'var(--process)' : 'var(--text-muted)' }}>{gained > 0 ? '+' : '−'}{formatViews(Math.abs(gained))}</span> : null}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 mt-2 h-[26px] text-[15px] font-medium" style={{ color: 'var(--text)' }}>
                  <Add className="w-4 h-4" /> Add
                </span>
              )}
            </>
          );
          return account
            ? <a key={n} href={`https://${HINTS[n].replace('name', account.handle)}`} target="_blank" rel="noopener noreferrer" className="tracker-account" title={`@${account.handle}`}>{body}</a>
            : <button key={n} type="button" onClick={() => setAdding(a => (a === n ? null : n))} aria-expanded={adding === n} className="tracker-account">{body}</button>;
        })}
      </div>
      <Collapse open={!!adding}>
        <div className="p-4" style={{ borderTop: '1px solid var(--line)' }}>
          <AddAccount onCall={onCall} brand={brand} hint={adding ? HINTS[adding] : ''} onDone={() => setAdding(null)} />
        </div>
      </Collapse>
    </Panel>
  );
}

// Followers won or lost over the days on record, up to a month.
function followersGained(days: Day[], id: string): number | null {
  const list = days.filter(d => d.account_id === id && d.followers != null);
  return list.length > 1 ? list[list.length - 1].followers! - list[0].followers! : null;
}

function AddAccount({ onCall, brand, hint, onDone }: {
  onCall: (body: Record<string, string>) => Promise<void>; brand?: string; hint: string; onDone?: () => void;
}) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await onCall({ action: 'add', input: input.trim(), ...(brand ? { brand } : {}) });
      setInput('');
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit}>
      <div className="flex gap-2">
        <input
          type="text" value={input} onChange={e => setInput(e.target.value)} placeholder={hint} aria-label="Profile link" disabled={busy}
          className="flex-1 min-w-0 px-4 py-2.5 rounded-[var(--r-sm)] text-sm focus:outline-none disabled:opacity-50"
          style={{ background: 'var(--bg-app)', border: '1px solid var(--line)', color: 'var(--text)' }}
        />
        <Button variant="primary" size="sm" type="submit" disabled={busy || !input.trim()}>{busy ? 'Reading' : 'Add'}</Button>
      </div>
      {error && <p className="text-[13px] mt-2" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
    </form>
  );
}

// ── Views gained per day ─────────────────────────────────────────────────────
// Only what was actually measured: nothing is drawn until there are days to
// compare, rather than a chart guessed from publish dates.
function Growth({ days }: { days: Day[] }) {
  const bars = useMemo(() => {
    const byAccount = new Map<string, Day[]>();
    for (const d of days) byAccount.set(d.account_id, [...(byAccount.get(d.account_id) ?? []), d]);
    const gained = new Map<string, number>();
    for (const list of byAccount.values()) {
      for (let i = 1; i < list.length; i++) {
        gained.set(list[i].day, (gained.get(list[i].day) ?? 0) + Math.max(0, list[i].views - list[i - 1].views));
      }
    }
    return [...gained].sort(([a], [b]) => (a < b ? -1 : 1));
  }, [days]);
  if (bars.length < 3) return null;
  const max = Math.max(1, ...bars.map(b => b[1]));
  const total = bars.reduce((n, b) => n + b[1], 0);
  return (
    <Panel className="mt-3">
      <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
        <span className="tabular-nums" style={{ color: 'var(--text)' }}>+{formatViews(total)}</span> views in {bars.length} days
      </p>
      <div className="flex items-end gap-1 h-24 mt-4" role="img" aria-label={`Views gained each day, ${formatViews(total)} in ${bars.length} days`}>
        {bars.map(([d, v], i) => (
          <span key={d} title={`${day(`${d}T12:00`)}: ${v.toLocaleString('en-US')}`} className="tracker-bar" data-last={i === bars.length - 1} style={{ height: `${Math.max(2, (v / max) * 100)}%` }} />
        ))}
      </div>
      <div className="flex justify-between mt-2 text-[12px]" style={{ color: 'var(--text-faint)' }}>
        <span>{day(`${bars[0][0]}T12:00`)}</span><span>{day(`${bars[bars.length - 1][0]}T12:00`)}</span>
      </div>
    </Panel>
  );
}

// ── Do next ──────────────────────────────────────────────────────────────────
function MoveRow({ move: m }: { move: Move }) {
  const Icon = ICONS[m.to ?? m.post.network];
  const from = NETWORK_NAMES[m.post.network];
  const head = m.kind === 'rising' ? `Taking off on ${from}`
    : m.kind === 'repost' ? `Post it on ${NETWORK_NAMES[m.to!]}`
    : `Post it again on ${NETWORK_NAMES[m.to!]}`;
  const why = m.kind === 'uneven'
    ? `${formatViews(m.toPost!.views)} there, ${formatViews(m.post.views)} on ${from}`
    : `${formatViews(m.post.views)} on ${from}`;
  return (
    <a href={m.post.url} target="_blank" rel="noopener noreferrer" className="row">
      <Thumb piece={m.piece} />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2 text-[15px] font-medium" style={{ color: 'var(--text)' }}>
          <Icon className="w-3.5 h-3.5 flex-shrink-0" /> {head}
        </span>
        <span className="block text-[13px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>{m.piece.title}</span>
      </span>
      <span className="flex-shrink-0 text-right">
        <span className="block text-[15px] font-medium tabular-nums" style={{ color: 'var(--process)' }}>{times(m.times!)}</span>
        <span className="block text-[12px] tabular-nums" style={{ color: 'var(--text-muted)' }}>{why}</span>
      </span>
    </a>
  );
}

// ── What works ───────────────────────────────────────────────────────────────
function RuleRow({ rule, all }: { rule: Rule; all: Piece[] }) {
  const shown = rule.posts.map(k => all.find(p => p.key === k)).filter((p): p is Piece => !!p?.thumb).slice(0, 3);
  return (
    <div className="row">
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-medium leading-snug" style={{ color: 'var(--text)' }}>{rule.text}</span>
        <span className="block text-[13px] mt-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {rule.posts.length} videos at <span style={{ color: 'var(--process)' }}>{times(rule.times)}</span> your usual, the rest at {times(rule.rest)}
        </span>
      </span>
      <span className="hidden sm:flex gap-1.5 flex-shrink-0">{shown.map(p => <Thumb key={p.key} piece={p} />)}</span>
    </div>
  );
}

// ── Posts ────────────────────────────────────────────────────────────────────
function Posts({ all, networks, usual }: { all: Piece[]; networks: Network[]; usual: Map<string, number> }) {
  const [sort, setSort] = useState<'new' | 'best'>('new');
  const [count, setCount] = useState(PAGE);
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => (sort === 'new' ? all : [...all].sort((a, b) => (b.best ?? 0) - (a.best ?? 0))), [all, sort]);
  if (!all.length) return null;
  return (
    <Section
      label="Posts"
      action={<Seg options={[{ id: 'new', label: 'New' }, { id: 'best', label: 'Best' }]} value={sort} onChange={s => { setSort(s); setCount(PAGE); }} />}
    >
      <div className="tracker-table" style={{ '--cols': networks.length } as React.CSSProperties}>
        <div className="tracker-tr tracker-th" aria-hidden="true">
          <span />
          {networks.map(n => { const Icon = ICONS[n]; return <span key={n} className="flex justify-end" title={NETWORK_NAMES[n]}><Icon className="w-3.5 h-3.5" /></span>; })}
        </div>
        {list.slice(0, count).map(p => (
          <PieceRow key={p.key} piece={p} networks={networks} usual={usual} open={open === p.key} onToggle={() => setOpen(o => (o === p.key ? null : p.key))} />
        ))}
      </div>
      {count < list.length && <div className="mt-4 flex justify-center"><Button variant="ghost" size="sm" onClick={() => setCount(c => c + PAGE)}>Show more</Button></div>}
    </Section>
  );
}

const tone = (t: number | null) => (t == null ? 'var(--text)' : t >= WORKED ? 'var(--process)' : t <= 0.5 ? 'var(--text-faint)' : 'var(--text)');

function PieceRow({ piece, networks, usual, open, onToggle }: {
  piece: Piece; networks: Network[]; usual: Map<string, number>; open: boolean; onToggle: () => void;
}) {
  const at = (n: Network): Post | undefined => piece.posts.find(p => p.network === n);
  const w = piece.watched;
  return (
    <div className="tracker-item" data-open={open}>
      <button type="button" className="tracker-tr w-full text-left" onClick={onToggle} aria-expanded={open}>
        <span className="flex items-center gap-3 min-w-0">
          <Thumb piece={piece} />
          <span className="min-w-0">
            <span className="block text-[14px] font-medium leading-snug line-clamp-2" style={{ color: 'var(--text)' }}>{piece.title}</span>
            <span className="block text-[12px] mt-0.5" style={{ color: 'var(--text-faint)' }}>{day(piece.published_at)}</span>
          </span>
        </span>
        {networks.map(n => {
          const post = at(n);
          const Icon = ICONS[n];
          return (
            <span key={n} className="tracker-cell" data-empty={!post} style={{ color: post ? tone(timesUsual(post, usual)) : 'var(--text-faint)' }}>
              <Icon className="w-3 h-3 sm:hidden" style={{ color: 'var(--text-faint)' }} />
              <span className="sr-only">{NETWORK_NAMES[n]}</span>
              {post ? (post.views != null ? formatViews(post.views) : `${formatViews(post.likes ?? 0)} likes`) : '–'}
            </span>
          );
        })}
      </button>
      <Collapse open={open}>
        <div className="tracker-more">
          {w && (
            <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3 mb-4">
              <div><dt>Opens with</dt><dd>{w.hook}</dd></div>
              <div><dt>First second</dt><dd>{w.first_second}</dd></div>
            </dl>
          )}
          <div className="flex flex-wrap gap-2">
            {piece.posts.map(p => {
              const t = timesUsual(p, usual);
              const Icon = ICONS[p.network];
              return (
                <a key={p.network} href={p.url} target="_blank" rel="noopener noreferrer" className="chip flex items-center gap-2">
                  <Icon className="w-3 h-3" />{NETWORK_NAMES[p.network]}{t != null && <span className="tabular-nums" style={{ color: tone(t) }}>{times(t)}</span>}
                  <ArrowUpRight className="w-3 h-3" />
                </a>
              );
            })}
          </div>
        </div>
      </Collapse>
    </div>
  );
}

// A picture that will not load (TikTok's expire) leaves the platform's mark.
function Thumb({ piece }: { piece: Piece }) {
  const [broken, setBroken] = useState(false);
  const Icon = ICONS[piece.posts[0].network];
  return (
    <span className="tracker-thumb">
      {piece.thumb && !broken
        ? <img src={piece.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
        : <Icon className="w-3.5 h-3.5" />}
    </span>
  );
}
