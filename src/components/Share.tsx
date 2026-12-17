import { useEffect, useRef, useState } from 'react';
import { CloseCircleOutlineIcon as Close, CopyOutlineIcon as Copy, DownloadMinimalisticOutlineIcon as Down, ShareOutlineIcon as Out } from '@solar-icons/react';
import { CARD, drawAward, drawRecap, medal, type Award } from '../lib/cards';
import type { Account, Period } from '../lib/tracker';
import { Check } from './BrandIcons';
import { Button, Seg } from './Page';

export type Shared = { recap: Period; name: string; accounts: Account[] } | { award: Award };

// A picture of a week, a month or a milestone, ready to post.
export function Share({ what, onClose }: { what: Shared; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [period, setPeriod] = useState<Period>('recap' in what ? what.recap : 30);
  const [file, setFile] = useState<File | null>(null);
  const [said, setSaid] = useState<'' | 'copied' | 'failed'>('');
  const name = 'award' in what ? `${what.award.n}-${what.award.word}` : period === 7 ? 'week' : 'month';

  // The file is made before anyone presses a button: browsers only let a press
  // open the share sheet if nothing is waited for in between.
  useEffect(() => {
    let on = true;
    const c = canvas.current!;
    setFile(null);
    ('award' in what ? drawAward(c, what.award) : drawRecap(c, what.name, what.accounts, period))
      .then(() => c.toBlob(b => { if (on && b) setFile(new File([b], `chumoku-${name}.png`, { type: 'image/png' })); }))
      .catch(() => on && setSaid('failed'));
    return () => { on = false; };
  }, [what, period, name]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const canShare = !!file && !!navigator.canShare?.({ files: [file] });
  const save = () => {
    const url = URL.createObjectURL(file!);
    Object.assign(document.createElement('a'), { href: url, download: file!.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const copy = async () => {
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': file! })]); setSaid('copied'); } catch { setSaid('failed'); }
  };
  return (
    <div className="sheet-back animate-fade-in" onClick={onClose}>
      <div className="share" role="dialog" aria-modal="true" aria-label="Share" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 mb-4">
          {'recap' in what ? <Seg<'7' | '30'> options={[{ id: '7', label: 'Week' }, { id: '30', label: 'Month' }]} value={period === 7 ? '7' : '30'} onChange={v => setPeriod(v === '7' ? 7 : 30)} /> : <span />}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Close className="w-5 h-5" /></button>
        </div>
        <canvas ref={canvas} width={CARD.w} height={CARD.h} data-ready={!!file} role="img" aria-label="The picture to share" />
        <div className="flex gap-2 mt-4">
          {canShare && <Button variant="primary" className="flex-1" onClick={() => { navigator.share({ files: [file!] }).catch(() => {}); }}><Out className="w-4 h-4" />Share</Button>}
          <Button variant={canShare ? 'secondary' : 'primary'} className="flex-1" disabled={!file} onClick={save}><Down className="w-4 h-4" />Save</Button>
          <Button variant="secondary" className="flex-1" disabled={!file} onClick={copy}>{said === 'copied' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{said === 'copied' ? 'Copied' : 'Copy'}</Button>
        </div>
        {said === 'failed' && <p className="text-[13px] mt-3 text-center" style={{ color: 'var(--text-muted)' }}>That did not work here. Save it instead.</p>}
      </div>
    </div>
  );
}

const SIZE = 104;
export function Medal({ award, onClick }: { award: Award; onClick: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { n, word, account } = award;
  useEffect(() => {
    const draw = () => {
      const c = canvas.current?.getContext('2d');
      if (!c) return;
      c.setTransform(3, 0, 0, 3, 0, 0);
      c.clearRect(0, 0, SIZE, SIZE);
      medal(c, SIZE / 2, SIZE / 2, SIZE / 2 - 1, n, word, account?.network ?? null);
    };
    draw();
    document.fonts.ready.then(draw);
  }, [n, word, account?.network]);
  return (
    <button type="button" className="medal" onClick={onClick} title="Share">
      <canvas ref={canvas} width={SIZE * 3} height={SIZE * 3} style={{ width: SIZE, height: SIZE }} role="img" aria-label={`${n.toLocaleString('en-US')} ${word}${account ? ` for ${account.name ?? account.handle}` : ''}`} />
    </button>
  );
}
