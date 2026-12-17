import { useRef, useState } from 'react';
import { ArrowRightUpOutlineIcon as Out, TrashBinMinimalisticOutlineIcon as Trash } from '@solar-icons/react';
import type { Note } from '../lib/tracker';
import { Button, Page, PageHead } from './Page';

// Ideas, written down or kept from an answer or a post. Type and it is saved.
export function NotesView({ notes, onSave, onDelete }: {
  notes: Note[]; onSave: (note: { id?: string; text: string }) => Promise<void>; onDelete: (id: string) => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try { await onSave({ text }); setText(''); } catch { /* the app says it */ } finally { setBusy(false); }
  };
  return (
    <Page>
      <PageHead title="Notes" />
      <form className="note note--new" onSubmit={e => { e.preventDefault(); save(); }}>
        <textarea
          rows={3} value={text} placeholder="An idea" aria-label="New note" onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); } }}
        />
        <div className="flex justify-end"><Button type="submit" size="sm" variant="primary" disabled={!text.trim() || busy}>Save</Button></div>
      </form>
      <div className="notes">
        {notes.map(n => <NoteCard key={n.id} note={n} onSave={t => onSave({ id: n.id, text: t })} onDelete={() => onDelete(n.id)} />)}
      </div>
    </Page>
  );
}

function NoteCard({ note, onSave, onDelete }: { note: Note; onSave: (text: string) => Promise<void>; onDelete: () => void }) {
  const [text, setText] = useState(note.text);
  const area = useRef<HTMLDivElement>(null);
  return (
    <article className="note">
      {/* The hidden copy sizes the field, so a note is as tall as its words. */}
      <div className="grow-field" ref={area} data-text={`${text} `}>
        <textarea
          value={text} aria-label="Note" rows={1} onChange={e => setText(e.target.value)}
          onBlur={() => { if (!text.trim()) setText(note.text); else if (text !== note.text) onSave(text).catch(() => {}); }}
        />
      </div>
      <footer>
        <span>{new Date(note.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
        {note.url && <a href={note.url} target="_blank" rel="noopener noreferrer" className="icon-btn" aria-label="Open the post" title="Open the post"><Out className="w-4 h-4" /></a>}
        <button type="button" className="icon-btn" onClick={onDelete} aria-label="Delete note" title="Delete"><Trash className="w-4 h-4" /></button>
      </footer>
    </article>
  );
}
