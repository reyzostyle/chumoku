// deno-lint-ignore-file no-explicit-any
import { corsHeaders } from '../_shared/http.ts';
import { PRICE } from '../_shared/tracker-core.ts';

// Subscribing, and stopping. The price is written into the checkout itself, so
// the number on the page and the number charged are the same constant. Who has
// paid is recorded by stripe-webhook.

const CORS = corsHeaders({ methods: 'POST, OPTIONS' });
const SITE = 'https://chumoku.co';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

export async function handle(req: Request, db: any, stripe: any): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: CORS });
  try {
    const token = req.headers.get('Authorization')?.replace('Bearer ', '');
    const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!user) return json({ error: 'Sign in again.' }, 401);
    const { action } = await req.json().catch(() => ({}));
    const { data: row, error } = await db.from('user_tokens').select('plan, stripe_customer_id, stripe_subscription_id').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    const state = (s: any) => json({ until: new Date(s.current_period_end * 1000).toISOString(), ending: !!s.cancel_at_period_end });

    if (action === 'checkout') {
      if (Deno.env.get('BILLING') !== 'on') return json({ error: 'Nothing to pay for yet. It is all free right now.' }, 400);
      if (row && row.plan !== 'free') return json({ error: 'You already have Pro.' }, 400);
      // A customer made under an old key is gone; starting without one is fine.
      const known = row?.stripe_customer_id ? await stripe.customers.retrieve(row.stripe_customer_id).catch(() => null) : null;
      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        ...(known && !known.deleted ? { customer: known.id } : { customer_email: user.email }),
        line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: PRICE * 100, recurring: { interval: 'month' }, product_data: { name: 'Chumoku Pro' } } }],
        allow_promotion_codes: true,
        metadata: { userId: user.id },
        success_url: `${SITE}/?checkout=success#/settings`, cancel_url: `${SITE}/#/settings`,
      });
      return json({ url: session.url });
    }

    if (!row?.stripe_subscription_id) return json(action === 'status' ? {} : { error: 'There is no subscription to change.' }, action === 'status' ? 200 : 400);
    if (action === 'status') return state(await stripe.subscriptions.retrieve(row.stripe_subscription_id));
    // It runs to the end of what was paid for, and can be taken back until then.
    if (action === 'cancel' || action === 'resume') return state(await stripe.subscriptions.update(row.stripe_subscription_id, { cancel_at_period_end: action === 'cancel' }));
    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    console.error('[billing]', e);
    return json({ error: '' }, 500);
  }
}
