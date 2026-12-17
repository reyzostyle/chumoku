import { useState } from 'react';
import { PLANS, type PlanName } from '../lib/tracker';
import { Check } from './BrandIcons';
import { Button, Seg } from './Page';

// The plans side by side, on the landing page and under Upgrade. A phone shows
// one at a time, in a box as tall as the tallest.
const HAS: Record<PlanName, string[]> = {
  free: [`${PLANS.free.accounts} accounts`, 'MCP'],
  pro: [`${PLANS.pro.accounts} accounts`, `${PLANS.pro.messages} chat messages a month`, `${PLANS.pro.videos} videos watched a month`, 'MCP'],
  unlimited: ['Unlimited accounts', 'Unlimited chat', `${PLANS.unlimited.videos} videos watched a month`, 'MCP'],
};

export function Plans({ names = ['free', 'pro', 'unlimited'], current, off = [], soon, busy, action, onPick }: {
  names?: PlanName[]; current?: PlanName; off?: PlanName[]; soon?: boolean; busy?: PlanName | null; action: (plan: PlanName) => string; onPick: (plan: PlanName) => void;
}) {
  const [on, setOn] = useState<PlanName>(names.find(n => n !== 'free' && n !== current) ?? names[0]);
  return (
    <>
    <div className="plans-pick"><Seg<PlanName> options={names.map(n => ({ id: n, label: PLANS[n].label }))} value={on} onChange={setOn} /></div>
    <div className="plans" data-count={names.length}>
      {names.map(n => (
        <div key={n} className="card plan" data-on={n === on}>
          <p className="plan-name">{PLANS[n].label}</p>
          <p className="plan-price">${PLANS[n].price}{n !== 'free' && <span> a month</span>}</p>
          <ul>
            {HAS[n].map(h => <li key={h}><Check className="w-3.5 h-3.5" />{h}</li>)}
          </ul>
          <Button variant="primary" disabled={n === current || off.includes(n) || !!busy} onClick={() => onPick(n)}>{busy === n ? 'Opening' : n === current ? 'Your plan' : soon && off.includes(n) ? 'Soon' : action(n)}</Button>
        </div>
      ))}
    </div>
    <p className="plan-fair">Unlimited is within <a href="/terms#fair-use">fair use</a></p>
    </>
  );
}
