// deno-lint-ignore-file no-explicit-any
import { corsHeaders } from '../_shared/http.ts';
import { PRODUCTS } from '../_shared/stripe-products.ts';
import { PLANS, planOf } from '../_shared/tracker-core.ts';

// Subscribing, moving between the two plans, and stopping. The prices come from
// PLANS, so the number on the page and the number charged are the same constant.
// Who has paid is recorded by stripe-webhook.

const CORS = corsHeaders({ methods: 'POST, OPTIONS' });
const SITE = 'https://chumoku.co';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

type Paid = 'pro' | 'unlimited';
const STORED = { pro: 'pro', unlimited: 'agency' };      // what user_tokens.plan calls them

// The product's own price when it is the amount the page shows. Otherwise one is
// added to the product, so what is shown is always what is charged, and people
// who already pay keep the price they agreed to.
async function priceFor(stripe: any, plan: Paid): Promise<string> {
  const cents = PLANS[plan].price * 100, product = PRODUCTS[plan];
  const { data } = await stripe.prices.list({ product, active: true, type: 'recurring', limit: 100 });
  const right = data.find((p: any) => p.currency === 'usd' && p.unit_amount === cents && p.recurring.interval === 'month' && p.recurring.interval_count === 1);
  return right?.id ?? (await stripe.prices.create(
    { currency: 'usd', unit_amount: cents, recurring: { interval: 'month' }, product }, { idempotencyKey: `${product}_${cents}` })).id;
}

export async function handle(req: Request, db: any, stripe: any): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: CORS });
  try {
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!user) return json({ error: 'Sign in again.' }, 401);
    const { action, plan } = await req.json().catch(() => ({}));
    const { data: row, error } = await db.from('user_tokens').select('plan, stripe_customer_id, stripe_subscription_id').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    const has = planOf(row?.plan), id = row?.stripe_subscription_id;
    const state = (s: any) => json({ until: new Date(s.current_period_end * 1000).toISOString(), ending: !!s.cancel_at_period_end });

    if (action === 'checkout' || action === 'switch') {
      if (Deno.env.get('BILLING') !== 'on') return json({ error: 'Nothing to pay for yet. It is all free right now.' }, 400);
      if (plan !== 'pro' && plan !== 'unlimited') return json({ error: 'Pick a plan.' }, 400);
      if (has === plan) return json({ error: `You already have ${PLANS[plan as Paid].label}.` }, 400);
    }
    if (action === 'checkout') {
      if (has !== 'free') return json({ error: 'This account already has a plan. Reload the page.' }, 400);
      // A customer made under an old key is gone; starting without one is fine.
      const known = row?.stripe_customer_id ? await stripe.customers.retrieve(row.stripe_customer_id).catch(() => null) : null;
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        ...(known && !known.deleted ? { customer: known.id } : { customer_email: user.email }),
        line_items: [{ quantity: 1, price: await priceFor(stripe, plan) }],
        allow_promotion_codes: true,
        metadata: { userId: user.id },
        success_url: `${SITE}/?checkout=success#/settings`, cancel_url: `${SITE}/#/upgrade`,
      });
      return json({ url: session.url });
    }

    if (!id) return action === 'status' ? json({}) : json({ error: 'This plan was not bought here, so it cannot be changed here.' }, 400);
    if (action === 'status') return state(await stripe.subscriptions.retrieve(id));
    // It runs to the end of what was paid for, and can be taken back until then.
    if (action === 'cancel' || action === 'resume') return state(await stripe.subscriptions.update(id, { cancel_at_period_end: action === 'cancel' }));
    if (action === 'switch') {
      const now = await stripe.subscriptions.retrieve(id);
      // Going up is charged at once, less what is left of the old plan; if the
      // card says no, nothing changes. Going down leaves a credit for next month.
      const up = PLANS[plan as Paid].price > PLANS[has].price;
      const next = await stripe.subscriptions.update(id, {
        items: [{ id: now.items.data[0].id, price: await priceFor(stripe, plan) }], cancel_at_period_end: false,
        proration_behavior: up ? 'always_invoice' : 'create_prorations', payment_behavior: 'error_if_incomplete',
      });
      const { error: no } = await db.from('user_tokens').update({ plan: STORED[plan as Paid] }).eq('user_id', user.id);
      if (no) throw no;
      return state(next);
    }
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('[billing]', e);
    return (e as any)?.type === 'StripeCardError' ? json({ error: 'The card was declined, so nothing changed.' }, 402) : json({ error: '' }, 500);
  }
}
