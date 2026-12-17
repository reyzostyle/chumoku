import { useEffect, useRef, useState } from 'react';
import { ArrowUpOutlineIcon as Send, BookmarkOutlineIcon as Bookmark } from '@solar-icons/react';
import { Check } from './BrandIcons';
import { Section } from './Page';

export interface Exchange { q: string; a: string; failed?: boolean }

const STARTERS = ['What changed?', 'What is working best and why?', 'What should I post next?'];

export function AskBoard({ thread, asking, onAsk, onKeep }: {
  thread: Exchange[]; asking: string | null; onAsk: (q: string) => void; onKeep: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (asking) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [asking, thread.length]);
  const send = (q: string) => { if (q.trim() && !asking) { onAsk(q.trim()); setText(''); } };
  return (
    <Section label="Ask">
      {thread.map((x, i) => <Answer key={i} {...x} onKeep={onKeep} />)}
      {asking && (
        <div className="mb-8" ref={end}>
          <p className="text-[15px] font-medium mb-2" style={{ color: 'var(--text)' }}>{asking}</p>
          <p className="text-working text-[15px]">Looking through the posts</p>
        </div>
      )}
      <form className="ask" onSubmit={e => { e.preventDefault(); send(text); }}>
        <textarea
          rows={1} value={text} placeholder="Ask about this board" aria-label="Ask about this board"
          onChange={e => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(160, e.target.scrollHeight)}px`; }}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); e.currentTarget.style.height = 'auto'; } }}
        />
        <button type="submit" aria-label="Send" disabled={!text.trim() || !!asking}><Send className="w-4 h-4" /></button>
      </form>
      {!thread.length && !asking && (
        <div className="flex flex-wrap gap-2 mt-3">
          {STARTERS.map(s => <button key={s} type="button" className="chip" onClick={() => send(s)}>{s}</button>)}
        </div>
      )}
    </Section>
  );
}

function Answer({ q, a, failed, onKeep }: Exchange & { onKeep: (text: string) => Promise<void> }) {
  const [kept, setKept] = useState(false);
  return (
    <div className="mb-8 animate-msg-in">
      <p className="text-[15px] font-medium mb-2" style={{ color: 'var(--text)' }}>{q}</p>
      {failed ? <p className="text-[15px]" style={{ color: 'var(--text-muted)' }}>{a}</p> : (
        <>
          <Prose text={a} />
          <button type="button" className="keep" disabled={kept} onClick={async () => { await onKeep(`${q}\n\n${a.replace(/\*\*/g, '')}`); setKept(true); }}>
            {kept ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}{kept ? 'In notes' : 'Save to notes'}
          </button>
        </>
      )}
    </div>
  );
}

// The little markdown the model is allowed: paragraphs, "- " lines and **bold**.
export function Prose({ text }: { text: string }) {
  const bold = (s: string) => s.split(/\*\*(.+?)\*\*/g).map((x, i) => (i % 2 ? <strong key={i}>{x}</strong> : x));
  return (
    <div className="prose-sm">
      {text.split(/\n+/).filter(l => l.trim()).map((l, i) => {
        const item = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)/);
        return item ? <p key={i} className="li">{bold(item[1])}</p> : <p key={i}>{bold(l.replace(/^#+\s*/, ''))}</p>;
      })}
    </div>
  );
}
