import { PLANS, type PlanName } from '../lib/tracker';
import { Check } from './BrandIcons';
import { Button } from './Page';

// The plans side by side, on the landing page and in Settings.
const HAS: Record<PlanName, string[]> = {
  free: [`${PLANS.free.accounts} accounts`, 'Claude and Codex'],
  pro: [`${PLANS.pro.accounts} accounts`, `${PLANS.pro.messages} chat messages a month`, `${PLANS.pro.videos} videos watched a month`, 'Claude and Codex'],
  unlimited: ['Unlimited accounts', 'Unlimited chat', `${PLANS.unlimited.videos} videos watched a month`, 'Claude and Codex'],
};

export function Plans({ names = ['free', 'pro', 'unlimited'], current, soon, busy, action, onPick }: {
  names?: PlanName[]; current?: PlanName; soon?: boolean; busy?: PlanName | null; action: (plan: PlanName) => string; onPick: (plan: PlanName) => void;
}) {
  return (
    <>
    <div className="plans" data-count={names.length}>
      {names.map(n => (
        <div key={n} className="plan">
          <p className="text-[15px] font-medium">{PLANS[n].label}</p>
          <p className="plan-price">${PLANS[n].price}{n !== 'free' && <span> a month</span>}</p>
          <ul>
            {HAS[n].map(h => <li key={h}><Check className="w-3.5 h-3.5" />{h}</li>)}
          </ul>
          <Button variant="primary" disabled={n === current || soon || !!busy} onClick={() => onPick(n)}>{busy === n ? 'Opening' : n === current ? 'Your plan' : soon ? 'Soon' : action(n)}</Button>
        </div>
      ))}
    </div>
    <p className="plan-fair">Unlimited is within <a href="/terms#fair-use">fair use</a></p>
    </>
  );
}
