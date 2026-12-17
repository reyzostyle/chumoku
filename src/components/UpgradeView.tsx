import { useEffect, useState } from 'react';
import { PLANS, tracker, type PlanName, type TrackerState } from '../lib/tracker';
import { Confirm } from './AccountSheet';
import { Page, PageHead } from './Page';
import { Plans } from './Plans';

export type Sub = { until?: string; ending?: boolean };
export const bill = <T,>(action: string, plan?: PlanName) => tracker<T>(action, { plan }, 'That did not work. Try again.', 'billing');

// Choosing a plan. Cancelling one lives in Settings.
export function UpgradeView({ plan }: { plan: TrackerState['plan'] }) {
  const paid = plan.name !== 'free' && plan.billing;
  const [sub, setSub] = useState<Sub>({});
  const [busy, setBusy] = useState<PlanName | null>(null);
  const [sure, setSure] = useState<PlanName | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { if (paid) bill<Sub>('status').then(setSub).catch(() => {}); }, [paid]);
  const pick = async (to: PlanName) => {
    setBusy(to); setError(''); setSure(null);
    try {
      if (!paid) { window.location.href = (await bill<{ url: string }>('checkout', to)).url; return; }
      await bill('switch', to);
      window.location.reload();
    } catch (e) { setError((e as Error).message); setBusy(null); }
  };
  // Until selling starts everyone has Pro, and a plan that was not bought here
  // cannot be swapped here.
  const off: PlanName[] = !plan.billing || (paid && !sub.until) ? (['pro', 'unlimited'] as const).filter(n => n !== plan.name) : [];
  const { label } = PLANS[plan.name];
  return (
    <Page>
      <PageHead title={plan.name === 'unlimited' ? 'Plans' : 'Upgrade'} subtitle={plan.billing ? undefined : 'Pro is free while Chumoku is new.'} />
      {sure && (
        <div className="mb-6"><Confirm
          text={sure === 'unlimited' ? `$${PLANS.unlimited.price} a month from now, less what is left of ${label}.` : `$${PLANS[sure].price} a month. What is left of ${label} comes off the next bills.`}
          yes={`Switch to ${PLANS[sure].label}`} onYes={() => pick(sure)} onNo={() => setSure(null)}
        /></div>
      )}
      {error && <p className="text-[14px] mb-6" style={{ color: 'rgb(var(--danger-rgb))' }}>{error}</p>}
      <Plans
        names={plan.name === 'free' ? ['free', 'pro', 'unlimited'] : ['pro', 'unlimited']} current={plan.name} off={off} soon={!plan.billing} busy={busy}
        action={n => `${paid ? 'Switch to' : 'Get'} ${PLANS[n].label}`} onPick={n => (paid ? setSure(n) : pick(n))}
      />
    </Page>
  );
}
