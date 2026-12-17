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
