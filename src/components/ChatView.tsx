import { useEffect, useRef, useState } from 'react';
import { ArrowUpOutlineIcon as Send } from '@solar-icons/react';
import { PLANS, type Exchange, type Plan } from '../lib/tracker';
import { Button, Page } from './Page';
import { Prose } from './Prose';

const STARTERS = ['How is it going this week?', 'What should I double down on?', 'What should I post next?', 'Write my next script'];

// One conversation about everything on the tables.
export function ChatView({ chat, asking, failed, plan, onAsk, onClear }: {
  chat: Exchange[]; asking: string | null; failed: { q: string; why: string } | null; plan: Plan;
  onAsk: (q: string) => void; onClear: () => void;
}) {
  const [text, setText] = useState('');
  const [sure, setSure] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: first.current ? 'auto' : 'smooth' });
    first.current = false;
  }, [chat.length, asking, failed]);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  const send = (q: string) => { if (q.trim() && !asking) { onAsk(q.trim()); setText(''); } };
  const most = PLANS[plan.name].messages, left = Math.max(0, most - plan.messages);

  const empty = most > 0 && !chat.length && !asking && !failed;

  return (
    <Page className={empty ? 'chat chat--empty' : 'chat'}>
      <header className="flex items-center gap-4 mb-8">
        <h1 className="t-title flex-1">Chat</h1>
        {chat.length > 0 && !asking && <Button variant="text" size="sm" onClick={() => (sure ? (setSure(false), onClear()) : setSure(true))}>{sure ? 'Clear it for good?' : 'Clear'}</Button>}
      </header>
      <div className={empty ? 'flex-1 flex items-center' : 'flex-1'}>
        {chat.map(x => <div key={x.id} className="mb-10"><p className="said">{x.q}</p><Prose text={x.a} /></div>)}
        {failed && !asking && <div className="mb-10"><p className="said">{failed.q}</p><p className="text-[15px]" style={{ color: 'var(--text-muted)' }}>{failed.why}</p></div>}
        {asking && <div className="mb-10"><p className="said">{asking}</p><p className="flex items-center gap-3 text-[15px]"><img src="/mascot/chumoku-thinking.svg" alt="" className="w-8 h-8 bob" /><span className="text-working">Looking through your posts</span></p></div>}
        {!most && !asking && (
          <div className="flex flex-wrap items-center gap-4"><p className="text-[15px]" style={{ color: 'var(--text-muted)' }}>Chat comes with a paid plan.</p><Button variant="primary" size="sm" onClick={() => { window.location.hash = '#/upgrade'; }}>See plans</Button></div>
        )}
        {empty && (
          <div className="chat-hi"><img src="/mascot/chumoku-happy.png" alt="" />{STARTERS.map(s => <button key={s} type="button" onClick={() => send(s)}>{s}<Send className="w-4 h-4" /></button>)}</div>
        )}
        <div ref={end} className="chat-end" />
      </div>
      {most > 0 && <div className="chat-bar">
        <form className="ask" onSubmit={e => { e.preventDefault(); send(text); }}>
          <textarea
            rows={1} value={text} placeholder="Ask about your accounts" aria-label="Ask about your accounts"
            onChange={e => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(160, e.target.scrollHeight)}px`; }}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); e.currentTarget.style.height = 'auto'; } }}
          />
          <button type="submit" aria-label="Send" disabled={!text.trim() || !!asking}><Send className="w-4 h-4" /></button>
        </form>
        {left <= 20 && left < most && <p className="text-[12px] text-center mt-2" style={{ color: 'var(--text-faint)' }}>{left === 1 ? '1 message' : `${left} messages`} left this month</p>}
      </div>}
    </Page>
  );
}
