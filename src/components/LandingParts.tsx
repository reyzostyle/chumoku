import { useState } from 'react';
import { ChatRoundLineOutlineIcon as Chat, SettingsOutlineIcon as Settings, UserOutlineIcon as Person } from '@solar-icons/react';
import { SAMPLE } from '../lib/sample';
import type { Board, Network } from '../lib/tracker';
import { BoardTable } from './BoardView';
import { Check, Claude } from './BrandIcons';
import { Delta } from './Delta';
import { NetworkIcon } from './NetworkIcon';
import { Seg } from './Page';
import { Summary } from './Summary';

const NONE = new Set<string>();
const INSTAGRAM = 'linear-gradient(45deg, #FEDA75, #FA7E1E 25%, #D62976 55%, #962FBF 80%, #4F5BD5)';
const TILES: [Network, string, string?][] = [
  ['tiktok', '#000'], ['youtube', '#FF0033'], ['instagram', INSTAGRAM], ['x', '#000'],
  ['twitch', '#9146FF'], ['snapchat', '#FFFC00', '#000'], ['facebook', '#0866FF'], ['reddit', '#FF4500'],
];
const colour = (n: Network) => TILES.find(t => t[0] === n)![1];

// The networks drifting on both sides of the headline, four and four.
export function Floats() {
  return (
    <div className="floats" aria-hidden="true">
      {TILES.map(([n, back, ink]) => <span key={n} data-n={n} style={{ background: back, color: ink ?? '#fff' }}><NetworkIcon network={n} /></span>)}
    </div>
  );
}

// The app itself in a window, with example accounts in it: it sorts, drags and
// switches periods.
export function Window({ onOpen }: { onOpen: () => void }) {
  const [board, setBoard] = useState<Board>({ id: 'demo', name: 'My accounts', columns: ['followers', 'views', 'usual', 'last'], sort: null, period: 30, accounts: SAMPLE.map(a => a.id) });
  const accounts = board.accounts.map(id => SAMPLE.find(a => a.id === id)!);
  return (
    <div className="shot">
      <div className="shot-rail" aria-hidden="true">
        <p className="rail-brand"><img src="/chumoku-mark.png" alt="" /><span>Chumoku</span></p>
        <p className="rail-link" aria-current="page"><Person /><span>Accounts</span></p>
        <p className="rail-link"><Chat /><span>Chat</span></p>
        <p className="rail-link mt-auto"><Settings /><span>Settings</span></p>
      </div>
      <div className="shot-main">
        <div className="flex items-center justify-between gap-3 mb-5">
          <p className="text-[20px] sm:text-[24px] font-medium tracking-tight">{board.name}</p>
          <Seg<'7' | '30'> options={[{ id: '7', label: '7 days' }, { id: '30', label: '30 days' }]} value={board.period === 7 ? '7' : '30'} onChange={v => setBoard(b => ({ ...b, period: v === '7' ? 7 : 30 }))} />
        </div>
        <Summary accounts={accounts} period={board.period} />
        <div className="tt-wrap"><BoardTable board={board} accounts={accounts} reading={NONE} failed={NONE} act={{ save: c => setBoard(b => ({ ...b, ...c })), open: onOpen }} /></div>
      </div>
    </div>
  );
}

function Tile({ network, size = 28 }: { network: Network; size?: number }) {
  return <span className="tile" style={{ background: colour(network), width: size, height: size }}><NetworkIcon network={network} className="w-1/2 h-1/2" /></span>;
}

const POSTS = [
  { pic: 'setup', title: 'My setup costs $0', n: 'tiktok', views: '412K', by: 2.4, text: '19x' },
  { pic: 'lake', title: 'Filmed in 4 minutes', n: 'youtube', views: '33K', by: 2.4, text: '3.4x' },
  { pic: 'car', title: 'Day 12 of posting daily', n: 'instagram', views: '2.1K', by: -0.66, text: '66%' },
] as const;

const FEATURES = [
  {
    title: 'Add a name. Done.', text: 'No passwords, nothing to connect. It reads what is public.',
    view: (
      <div className="w-full max-w-[300px] space-y-2">
        {(['tiktok', 'youtube', 'instagram'] as const).map((n, i) => (
          <p key={n} className="bit" style={{ animationDelay: `${i * 0.15}s` }}><Tile network={n} /><span className="flex-1">@yourname</span><Check className="w-4 h-4" style={{ color: 'var(--process)' }} /></p>
        ))}
      </div>
    ),
  },
  {
    title: 'See which one took off.', text: 'Every post next to what you usually get.',
    view: (
      <div className="w-full max-w-[340px] space-y-2">
        {POSTS.map(p => (
          <p key={p.pic} className="bit">
            <img src={`/shorts/${p.pic}.jpg`} alt="" loading="lazy" className="w-8 h-11 rounded-[8px] object-cover" />
            <span className="flex-1 min-w-0"><span className="block truncate">{p.title}</span><small>{p.views} views</small></span>
            <Delta by={p.by} text={p.text} />
          </p>
        ))}
      </div>
    ),
  },
  {
    title: 'Ask what to post next.', text: 'It knows your numbers and can watch your videos.',
    view: (
      <div className="w-full max-w-[340px]">
        <p className="said !mb-3 !text-[13px] !py-2 !px-3.5">What should I post next?</p>
        <p className="flex items-start gap-2.5 text-[13px] leading-[20px]"><img src="/chumoku-mark.png" alt="" className="w-4 h-auto mt-[3px] flex-shrink-0" /><span>Another setup video. The last one did <b>19x your usual</b>, and you have not made a second one.</span></p>
      </div>
    ),
  },
  {
    title: 'Leave with a script.', text: 'Built on what already worked for you.',
    view: (
      <div className="w-full max-w-[340px] bit !block !p-4 space-y-2.5">
        {[['Hook', 'This whole setup cost me nothing.'], ['Show', 'Three free tools, four seconds each.'], ['End', 'Back to the first shot, so it loops.']].map(([a, b]) => (
          <span key={a} className="flex gap-3 text-[13px] leading-[19px]"><span className="w-10 flex-shrink-0" style={{ color: 'var(--text-faint)' }}>{a}</span><span>{b}</span></span>
        ))}
      </div>
    ),
  },
];
export function Features() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {FEATURES.map(f => (
        <div key={f.title} className="feat rise">
          <div className="feat-view" aria-hidden="true">{f.view}</div>
          <h3 className="text-[19px] font-medium tracking-tight">{f.title}</h3>
          <p className="text-[15px] leading-[22px] mt-1.5 text-balance" style={{ color: 'var(--text-muted)' }}>{f.text}</p>
        </div>
      ))}
    </div>
  );
}

const WHO = [
  { title: 'You post one video everywhere', text: 'See where it worked without opening every app.' },
  { title: 'You run a few channels', text: 'A table for each, and one for all of them.' },
  { title: 'You watch your niche', text: 'Add anyone public and see what works for them.' },
];
export function Who() {
  return (
    <div className="grid gap-8 sm:gap-6 sm:grid-cols-3">
      {WHO.map(w => (
        <div key={w.title} className="rise pt-5" style={{ borderTop: '1px solid var(--line-strong)' }}>
          <h3 className="text-[17px] font-medium tracking-tight">{w.title}</h3>
          <p className="text-[15px] leading-[22px] mt-1.5 text-balance" style={{ color: 'var(--text-muted)' }}>{w.text}</p>
        </div>
      ))}
    </div>
  );
}

export function McpDemo() {
  return (
    <div className="mcp-chat">
      <p className="flex items-center gap-2 text-[13px] font-medium mb-6" style={{ color: 'var(--text-muted)' }}><Claude className="w-4 h-4" />Claude</p>
      <p className="said">Where should I post more?</p>
      <p className="text-[16px] leading-[25px] text-balance"><b className="font-medium">YouTube.</b> <span style={{ color: 'var(--text-muted)' }}>Your views there doubled this month, from only 18 posts.</span></p>
    </div>
  );
}
