import { Instagram } from './BrandIcons';
import { MARKS } from '../lib/marks';
import type { Network } from '../lib/tracker';

export function NetworkIcon({ network, className = 'w-4 h-4' }: { network: Network; className?: string }) {
  if (network === 'instagram') return <Instagram className={className} />;
  return <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true"><path d={MARKS[network]} /></svg>;
}
