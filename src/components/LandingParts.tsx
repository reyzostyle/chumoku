import { useState } from 'react';
import { ArrowUpOutlineIcon as Send, ChatRoundLineOutlineIcon as Chat, SettingsOutlineIcon as Settings, UserOutlineIcon as Person } from '@solar-icons/react';
import { SAMPLE } from '../lib/sample';
import { NETWORKS, NETWORK_IDS, cell, change, changeText, shown, type Board, type Network } from '../lib/tracker';
import { BoardTable } from './BoardView';
import { Check, Claude } from './BrandIcons';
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
        <div className="card tt-wrap"><BoardTable board={board} accounts={accounts} reading={NONE} failed={NONE} act={{ save: c => setBoard(b => ({ ...b, ...c })), open: onOpen }} /></div>
      </div>
    </div>
  );
}

const LINKS: [Network, string][] = [['tiktok', 'tiktok.com/@you'], ['youtube', 'youtube.com/@you'], ['instagram', 'instagram.com/you'], ['x', 'x.com/you'], ['twitch', 'twitch.tv/you']];
const HITS: { network: Network; pic: string; title: string; views: string; times: string }[] = [
  { network: 'tiktok', pic: 'car', title: 'Will it start?', views: '124K', times: '5.8x' },
  { network: 'youtube', pic: 'lake', title: 'Do not swim', views: '41K', times: '4.2x' },
  { network: 'instagram', pic: 'football', title: 'Worst corner', views: '15K', times: '2.4x' },
  { network: 'x', pic: 'setup', title: 'My desk now', views: '3.4K', times: '1.8x' },
];

// Three steps, each a piece of the app close up.
export function Steps() {
  const steps = [
    { title: 'Paste your links. No passwords.', body: <ul className="bit">{LINKS.map(([n, l]) => <li key={n}><NetworkIcon network={n} className="w-4 h-4" /><span>{l}</span><Check className="w-4 h-4 bit-ok" /></li>)}</ul> },
    { title: 'See what took off.', body: <ul className="bit">{HITS.map(h => <li key={h.title}><img src={`/shorts/${h.pic}.webp`} alt="" loading="lazy" /><span>{h.title}<small><NetworkIcon network={h.network} className="w-3 h-3" />{h.views} views</small></span><b>{h.times}<small>usual</small></b></li>)}</ul> },
    { title: 'Ask what to post next.', body: <div className="bit bit-chat"><p className="said">What do I post next?</p><p><b>Another cold start.</b> That one did 5.8x your usual, and nobody talks in the first second.</p><p className="said">Write it</p><p><b>Open on the key turning.</b> No intro, no music.</p></div> },
  ];
  return (
    <ol className="steps">
      {steps.map(x => <li key={x.title} className="rise"><div className="card step" aria-hidden="true">{x.body}</div><h3>{x.title}</h3></li>)}
    </ol>
  );
}

// What the agent gets out of a video, while it plays. The bars are its sound:
// loud at the start, an answer near the end, and then it stops.
const SAW = [
  ['First second', 'The result, before a word is said.'],
  ['Then', 'One question, held to the end.'],
  ['The end', 'Cuts on the answer. No goodbye.'],
];
const BARS = 96;
const WAVE = Array.from({ length: BARS }, (_, i) => {
  const at = i / BARS, loud = at < 0.07 ? 0.95 : at > 0.8 && at < 0.94 ? 0.9 : at >= 0.94 ? 0.3 : 0.28 + 0.34 * Math.abs(Math.sin(i * 0.21));
  const tall = Math.max(5, 92 * loud * (0.5 + 0.5 * Math.abs(Math.sin(i * 12.9898) * Math.cos(i * 4.1))));
  return `M${i * 10 + 5} ${(50 - tall / 2).toFixed(1)}V${(50 + tall / 2).toFixed(1)}`;
}).join('');
const Wave = () => <svg viewBox={`0 0 ${BARS * 10} 100`} preserveAspectRatio="none"><path d={WAVE} stroke="currentColor" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>;
export function Watched() {
  return (
    <div className="glow watch">
      <h2 className="land-h text-center">It watches your videos too.</h2>
      <div className="watch-play" aria-hidden="true"><Wave /><Wave /><i /></div>
      <dl>{SAW.map(([when, what]) => <div key={when}><dt>{when}</dt><dd>{what}</dd></div>)}</dl>
    </div>
  );
}

// Every network around the mark, the known ones closest to it. A dot is an
// empty place, # is the mark. A phone gets its own arrangement.
const WIDE = ['.aa.a.aa.', 'aaaa#aaaa', '.aa...aa.'], TALL = ['.aaa.', 'aa.aa', 'aa#aa', 'aa.aa', '.a.a.'];
function place(rows: string[]): (Network | '#' | null)[] {
  const wide = rows[0].length, mid = rows.length >> 1, cells = rows.join('').split('');
  const far = (i: number) => Math.hypot((i % wide) - (wide >> 1), Math.floor(i / wide) - mid);
  const near = cells.map((_, i) => i).filter(i => cells[i] === 'a').sort((a, b) => far(a) - far(b));
  return cells.map((c, i) => (c === '#' ? '#' : c === 'a' ? NETWORK_IDS[near.indexOf(i)] : null));
}
export function NetGrid() {
  return (
    <>
      <p className="sr-only">{NETWORK_IDS.map(n => NETWORKS[n].name).join(', ')}</p>
      {[WIDE, TALL].map(rows => (
        <div key={rows.length} className="net-grid" data-tall={rows === TALL || undefined} style={{ gridTemplateColumns: `repeat(${rows[0].length}, 1fr)` }} aria-hidden="true">
          {place(rows).map((n, i) => (n === '#' ? <span key={i} className="net-us"><img src="/chumoku-mark.png" alt="" /></span>
            : <span key={i} data-empty={!n || undefined}>{n && <NetworkIcon network={n} />}</span>))}
        </div>
      ))}
    </>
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
