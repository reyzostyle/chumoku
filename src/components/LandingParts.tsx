import { useState } from 'react';
import { ArrowUpOutlineIcon as Send, ChatRoundLineOutlineIcon as Chat, SettingsOutlineIcon as Settings, UserOutlineIcon as Person } from '@solar-icons/react';
import { SAMPLE } from '../lib/sample';
import { cell, change, changeText, shown, type Board, type Network } from '../lib/tracker';
import { BoardTable } from './BoardView';
import { Claude } from './BrandIcons';
import { Delta } from './Delta';
import { NetworkIcon } from './NetworkIcon';
import { PeriodPicker } from './PeriodPicker';
import { Summary } from './Summary';

const NONE = new Set<string>();
const INSTAGRAM = 'linear-gradient(45deg, #FEDA75, #FA7E1E 25%, #D62976 55%, #962FBF 80%, #4F5BD5)';
const TILES: [Network, string, string?][] = [
  ['tiktok', '#000'], ['youtube', '#FF0033'], ['instagram', INSTAGRAM], ['x', '#000'],
  ['twitch', '#9146FF'], ['snapchat', '#FFFC00', '#000'], ['facebook', '#0866FF'], ['reddit', '#FF4500'],
];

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
          <PeriodPicker value={board.period} onChange={period => setBoard(b => ({ ...b, period }))} />
        </div>
        <Summary accounts={accounts} period={board.period} />
        <div className="tt-wrap"><BoardTable board={board} accounts={accounts} reading={NONE} failed={NONE} act={{ save: c => setBoard(b => ({ ...b, ...c })), open: onOpen }} /></div>
      </div>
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

// A month of the example accounts, asked about in Claude.
const RANKED = SAMPLE.map(a => ({ network: a.network, name: a.name, views: cell(a, 'views', 30), by: change([a], 'views', 30) })).sort((x, y) => (y.by ?? 0) - (x.by ?? 0));
export function McpDemo() {
  return (
    <div className="mcp-chat">
      <p className="mcp-top"><Claude className="w-4 h-4" />Claude</p>
      <div className="mcp-talk">
        <p className="said">Where should I post more?</p>
        <p><b>YouTube.</b> Your views there doubled this month, from only 18 posts.</p>
        <ul>{RANKED.map(r => <li key={r.network}><NetworkIcon network={r.network} className="w-4 h-4" /><span>{r.name}</span>{shown(r.views)}<Delta by={r.by} text={changeText(r.by)} /></li>)}</ul>
      </div>
      <p className="mcp-reply" aria-hidden="true">Reply to Claude<i><Send className="w-4 h-4" /></i></p>
    </div>
  );
}
