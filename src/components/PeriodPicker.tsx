import { useEffect, useRef, useState } from 'react';
import { AltArrowDownOutlineIcon as Down } from '@solar-icons/react';
import type { Period } from '../lib/tracker';
import { Check } from './BrandIcons';
import { Seg } from './Page';

const LONG: [Period, string, string][] = [[90, '3 months', '3m'], [180, '6 months', '6m'], [365, '1 year', '1y']];

// A week, a month, and a third button holding everything longer. `wide` is the
// whole width of a phone.
export function PeriodPicker({ value, onChange, wide }: { value: Period; onChange: (p: Period) => void; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState<Period>(value > 30 ? value : 90);
  const box = useRef<HTMLDivElement>(null);
  const two = (full: string, short: string) => (wide ? full : <><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{full}</span></>);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const [, full, short] = LONG.find(l => l[0] === (value > 30 ? value : long))!;
  return (
    <div ref={box} className={wide ? 'relative seg-wide' : 'relative'}>
      <Seg<'7' | '30' | 'long'>
        options={[{ id: '7', label: two('7 days', '7d') }, { id: '30', label: two('30 days', '30d') }, { id: 'long', label: <span className="inline-flex items-center gap-1">{two(full, short)}<Down className="w-3 h-3" /></span> }]}
        value={value === 7 ? '7' : value === 30 ? '30' : 'long'}
        onChange={v => { if (v === 'long') setOpen(o => !o); else { setOpen(false); onChange(v === '7' ? 7 : 30); } }}
      />
      {open && (
        <div className="pop pop--right pop--small animate-scale-in" role="menu">
          {LONG.map(([p, label]) => (
            <button key={p} type="button" role="menuitemradio" aria-checked={value === p} className="pop-item" onClick={() => { setLong(p); setOpen(false); onChange(p); }}>
              <span>{label}</span>{value === p && <Check className="w-4 h-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
