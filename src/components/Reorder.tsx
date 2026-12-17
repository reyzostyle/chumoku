import { useRef, useState } from 'react';
import { HamburgerMenuOutlineIcon as Grip } from '@solar-icons/react';

// Dragging a list into order by a handle, with a mouse or a finger. The list
// reorders under the pointer as it moves; `onDone` gets the final order once.
export function useReorder(ids: string[], onDone: (ids: string[]) => void) {
  const [live, setLive] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());
  const order = live ?? ids;

  const move = (id: string, to: number) => {
    const next = order.filter(x => x !== id);
    next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
    return next;
  };

  const handle = (id: string, label: string) => (
    <button
      type="button"
      className="grip"
      aria-label={`Move ${label}`}
      onClick={e => e.stopPropagation()}
      onPointerDown={e => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setLive(ids);
        setDragging(id);
      }}
      onPointerMove={e => {
        if (dragging !== id) return;
        const above = order.filter(x => {
          if (x === id) return false;
          const box = rows.current.get(x)?.getBoundingClientRect();
          return box && box.top + box.height / 2 < e.clientY;
        }).length;
        if (order.indexOf(id) !== above) setLive(move(id, above));
      }}
      onPointerUp={() => {
        if (live && live.join() !== ids.join()) onDone(live);
        setLive(null);
        setDragging(null);
      }}
      onPointerCancel={() => { setLive(null); setDragging(null); }}
      onKeyDown={e => {
        const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        onDone(move(id, ids.indexOf(id) + step));
      }}
    >
      <Grip className="w-3.5 h-3.5" />
    </button>
  );
  const ref = (id: string) => (el: HTMLElement | null) => { if (el) rows.current.set(id, el); else rows.current.delete(id); };
  return { order, dragging, handle, ref };
}
