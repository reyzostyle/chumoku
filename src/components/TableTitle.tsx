import { useEffect, useRef, useState } from 'react';
import { AddCircleOutlineIcon as Plus, AltArrowDownOutlineIcon as Down, Pen2OutlineIcon as Pen, TrashBinMinimalisticOutlineIcon as Trash, WidgetOutlineIcon as All } from '@solar-icons/react';
import type { Board } from '../lib/tracker';
import { Check } from './BrandIcons';

// The page's title, which is also where every table is: press it to go to
// another one, make one, or rename or delete this one.
export function TableTitle({ boards, board, onNew, onRename, onDelete }: {
  boards: Board[]; board: Board | null; onNew: () => void; onRename?: (name: string) => void; onDelete?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) { setSure(false); return; }
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const name = board?.name ?? 'All tables';
  const commit = () => { const t = text?.trim(); if (t && t !== name) onRename?.(t); setText(null); };

  if (text != null) {
    return (
      <h1 className="t-title">
        <input
          autoFocus value={text} maxLength={60} aria-label="Table name" className="title-field" style={{ width: `${Math.max(6, text.length + 1)}ch` }}
          onFocus={e => e.currentTarget.select()} onChange={e => setText(e.target.value)} onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') setText(null); }}
        />
      </h1>
    );
  }
  const go = (hash: string) => { setOpen(false); window.location.hash = hash; };
  return (
    <div ref={box} className="relative w-fit max-w-full">
      <h1 className="t-title">
        <button type="button" className="title-btn" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-haspopup="menu">
          <span className="truncate">{name}</span><Down className="w-5 h-5" data-open={open} />
        </button>
      </h1>
      {open && (
        <div className="pop animate-scale-in" role="menu">
          <div className="pop-list">
            {boards.length > 1 && <button type="button" role="menuitem" className="pop-item" onClick={() => go('#/all')}><All className="w-4 h-4" /><span>All tables</span>{!board && <Check className="w-3.5 h-3.5" />}</button>}
            {boards.map(b => (
              <button key={b.id} type="button" role="menuitem" className="pop-item" onClick={() => go(`#/b/${b.id}`)}>
                <span>{b.name}</span><i>{b.accounts.length}</i>{b.id === board?.id && <Check className="w-3.5 h-3.5" />}
              </button>
            ))}
          </div>
          <div className="pop-foot">
            <button type="button" role="menuitem" className="pop-item" onClick={() => { setOpen(false); onNew(); }}><Plus className="w-4 h-4" /><span>New table</span></button>
            {onRename && <button type="button" role="menuitem" className="pop-item" onClick={() => { setOpen(false); setText(name); }}><Pen className="w-4 h-4" /><span>Rename</span></button>}
            {onDelete && boards.length > 1 && (
              <button type="button" role="menuitem" className="pop-item" style={{ color: 'rgb(var(--danger-rgb))' }} onClick={() => (sure ? onDelete() : setSure(true))}><Trash className="w-4 h-4" /><span>{sure ? 'Delete it for good?' : 'Delete'}</span></button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
