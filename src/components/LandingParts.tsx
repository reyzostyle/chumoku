import { useState } from 'react';
import { ChatRoundLineOutlineIcon as Chat, SettingsOutlineIcon as Settings, UserOutlineIcon as Person } from '@solar-icons/react';
import { SAMPLE } from '../lib/sample';
import type { Board, Network } from '../lib/tracker';
import { BoardTable } from './BoardView';
import { Check, Claude, Codex } from './BrandIcons';
import { Delta } from './Delta';
import { NetworkIcon } from './NetworkIcon';
import { Seg } from './Page';
import { Prose } from './Prose';
import { Summary } from './Summary';

const NONE = new Set<string>();
const INSTAGRAM = 'linear-gradient(45deg, #FEDA75, #FA7E1E 25%, #D62976 55%, #962FBF 80%, #4F5BD5)';
const TILES: [Network, string, string?][] = [
  ['tiktok', '#000'], ['youtube', '#FF0033'], ['instagram', INSTAGRAM], ['x', '#000'],
  ['twitch', '#9146FF'], ['snapchat', '#FFFC00', '#000'], ['facebook', '#0866FF'], ['reddit', '#FF4500'],
];
const colour = (n: Network) => TILES.find(t => t[0] === n)![1];

// The mascot, with the networks going round: in front, then behind.
export function Orbit() {
  return (
    <div className="orbit" aria-hidden="true">
      <img src="/mascot/chumoku-excited.svg" alt="" width={400} height={440} />
      {TILES.map(([n, back, ink], i) => (
        <span key={n} style={{ background: back, color: ink ?? '#fff', animationDelay: `${(-36 / TILES.length) * i}s` }}><NetworkIcon network={n} /></span>
      ))}
    </div>
  );
}

// The app itself in a window, with the mascot's accounts in it: it sorts,
// drags and switches periods.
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
        <div className="plate"><BoardTable board={board} accounts={accounts} reading={NONE} failed={NONE} act={{ save: c => setBoard(b => ({ ...b, ...c })), open: onOpen }} /></div>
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
        <p className="flex items-start gap-2.5 text-[13px] leading-[20px]"><img src="/mascot/chumoku-wink.svg" alt="" className="w-8 h-auto flex-shrink-0" /><span>Another setup video. The last one did <b>19x your usual</b>, and you have not made a second one.</span></p>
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
  { face: 'happy', title: 'You post one video everywhere', text: 'See where it worked without opening every app.' },
  { face: 'wink', title: 'You run a few channels', text: 'A table for each, and one for all of them.' },
  { face: 'excited', title: 'You watch your niche', text: 'Add anyone public and see what works for them.' },
];
export function Who() {
  return (
    <div className="grid gap-10 sm:gap-6 sm:grid-cols-3">
      {WHO.map(w => (
        <div key={w.face} className="rise text-center sm:text-left">
          <img src={`/mascot/chumoku-${w.face}.svg`} alt="" loading="lazy" width={400} height={440} className="w-20 h-auto mb-4 mx-auto sm:mx-0" />
          <h3 className="text-[19px] font-medium tracking-tight">{w.title}</h3>
          <p className="text-[15px] leading-[22px] mt-1.5 text-balance" style={{ color: 'var(--text-muted)' }}>{w.text}</p>
        </div>
      ))}
    </div>
  );
}

const ASKS = [
  {
    q: 'Write my next script', tools: ['Get posts', 'Watch video'],
    a: `Your setup video did **412K against a usual 21K**, so this one keeps its shape.
- **Hook:** "This whole setup cost me nothing." Show the desk in the first second.
- **Middle:** three free tools, four seconds each, one line per tool.
- **End:** cut back to the first shot so it loops.`,
  },
  {
    q: 'Why did my last video flop?', tools: ['Get posts', 'Watch video'],
    a: `It opens on **four seconds of your logo**. Your three best videos start in the middle of the action.
- Cut straight to second five, where you drop the phone.
- Post it again on TikTok first, that is where this topic does best for you.`,
  },
  {
    q: 'Where to post more?', tools: ['Get accounts'],
    a: `**YouTube.** Views there more than doubled in 30 days from 18 posts.
- TikTok is still your biggest and up 64%.
- Instagram is down 18% with more posts than YouTube, so stop making anything just for it.`,
  },
];
export function McpDemo() {
  const [at, setAt] = useState(0);
  const x = ASKS[at];
  return (
    <div className="mcp-chat">
      <p className="flex items-center gap-2 text-[13px] font-medium mb-5"><Claude className="w-4 h-4" style={{ color: '#D97757' }} />Claude</p>
      <div key={at} className="animate-fade-in min-h-[290px] sm:min-h-[270px]">
        <p className="said">{x.q}</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {x.tools.map(t => <span key={t} className="mcp-tool"><img src="/chumoku-mark.png" alt="" />{t}</span>)}
        </div>
        <Prose text={x.a} />
      </div>
      <div className="flex flex-wrap gap-2 mt-6">
        {ASKS.map((a, i) => <button key={a.q} type="button" className="chip" data-on={i === at} onClick={() => setAt(i)}>{a.q}</button>)}
      </div>
    </div>
  );
}
export const McpSteps = () => (
  <ol className="mcp-steps">
    <li><b>Copy your link</b>It is in Settings, under MCP.</li>
    <li><b>Paste it into your AI app</b>
      <span className="flex items-center gap-4 mt-2"><span className="flex items-center gap-1.5"><Claude className="w-4 h-4" />Claude</span><span className="flex items-center gap-1.5"><Codex className="w-4 h-4" />Codex</span><span>and others</span></span>
    </li>
    <li><b>Ask</b>It sees your accounts and posts, and can watch your videos.</li>
  </ol>
);
