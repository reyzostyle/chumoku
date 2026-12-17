// Up or down against the time before: an arrow, a colour and the number, the
// way a share price is shown. Nothing when there is nothing to compare with.
export function Delta({ by, text, title }: { by: number | null | undefined; text: string; title?: string }) {
  if (!by) return null;
  const up = by > 0;
  return (
    <span className="delta" data-up={up} title={title}>
      <svg viewBox="0 0 10 10" aria-hidden="true"><path d={up ? 'M5 1.5 9.2 8.5H.8z' : 'M5 8.5.8 1.5h8.4z'} /></svg>
      <span className="sr-only">{up ? 'up' : 'down'} </span>{text}
    </span>
  );
}
