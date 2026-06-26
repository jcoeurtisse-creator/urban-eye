import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'https://esm.sh/stripe@14?target=deno';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-04-10',
});

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async (req) => {
  const signature = req.headers.get('stripe-signature');
  const body = await req.text();

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature!,
      Deno.env.get('STRIPE_WEBHOOK_SECRET')!,
    );
  } catch (err) {
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  // Paiement réussi → passer en premium
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.CheckoutSession;
    const userId = session.metadata?.userId;
    const plan   = session.metadata?.plan;

    if (userId) {
      await supabase
        .from('profiles')
        .update({
          role: 'premium',
          stripe_customer_id:    session.customer as string,
          stripe_subscription_id: session.subscription as string,
          premium_plan: plan,
          premium_since: new Date().toISOString(),
        })
        .eq('id', userId);
    }
  }

  // Abonnement annulé → repasser en simple
  if (event.type === 'customer.subscription.deleted') {
    const subscription = event.data.object as Stripe.Subscription;
    await supabase
      .from('profiles')
        .update({
          role: 'simple',
          stripe_subscription_id: null,
          premium_plan: null,
        })
      .eq('stripe_subscription_id', subscription.id);
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
