import type { CSSProperties } from 'react';
import { Page, PageHead } from './Page';

// A screen before its numbers: the same titles, cards and rows in the same
// places, so nothing moves when they arrive.
const Bar = ({ w, h = 14, style }: { w: number | string; h?: number; style?: CSSProperties }) => <span className="sk block" style={{ width: w, height: h, maxWidth: '100%', ...style }} />;
const times = (n: number) => Array.from({ length: n }, (_, i) => i);
const ROUND = { borderRadius: 999 };

export function Waiting({ at }: { at: 'board' | 'all' | 'chat' | 'settings' | 'upgrade' }) {
  if (at === 'chat') return (
    <Page className="chat"><PageHead title="Chat" /><div className="flex-1" /><div className="chat-bar"><div className="ask" style={{ height: 54 }} /></div></Page>
  );
  if (at === 'settings') return (
    <Page>
      <PageHead title="Settings" />
      <div className="glow mb-3 h-[190px] min-[720px]:h-[152px]" />
      <div className="card set-list">{['Plan', 'Email', 'Password', 'Support', 'Discord', 'Delete account'].map(l => <div key={l} className="set"><h2>{l}</h2><Bar w={150} /></div>)}</div>
    </Page>
  );
  if (at === 'upgrade') return (
    <Page className="upgrade">
      <PageHead title="Upgrade" />
      <div className="plans" data-count="2">{times(2).map(i => <div key={i} className="card plan" data-on={!i}><Bar w={90} h={34} /><div className="grid gap-4 my-7">{times(4).map(j => <Bar key={j} w={150 + (j % 2) * 40} />)}</div><Bar w="100%" h={40} style={ROUND} /></div>)}</div>
    </Page>
  );
  const board = at === 'board';
  return (
    <Page>
      <header className="mb-6" aria-busy="true">
        <p className="t-title"><span className="sk block max-w-[60%]" style={{ width: '5.6em', height: '1.13em' }} /></p>
        {board && <span className="sk wait-pick" />}
      </header>
      <section className="card summary">
        <dl className="stats">{['Followers', 'Views', 'Posts'].map(l => <div key={l}><dt>{l}</dt><dd><span className="sk inline-block align-middle" style={{ width: '2.6em', height: '0.76em', maxWidth: '88%' }} /><span className="delta">&nbsp;</span></dd></div>)}</dl>
        <div className="line"><p className="line-say" data-rest>Views by posting day</p><div className="line-plot" /><div className="line-axis">&nbsp;</div></div>
      </section>
      <div className="card tt-wrap">
        <div className="wait-head sm:invisible"><span>Followers</span><span>Views</span></div>
        {times(4).map(i => (
          <div key={i} className="wait-row">
            {board && <span className="sk wait-pic" />}
            <div className="flex-1 grid gap-2"><Bar w={110} /><Bar w={64} h={10} /></div>
            {times(5).map(j => <Bar key={j} w={44} style={{ flexShrink: 0, display: j > 1 ? 'var(--wide)' : undefined }} />)}
          </div>
        ))}
      </div>
    </Page>
  );
}
