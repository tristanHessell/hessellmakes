import type { Config } from '@netlify/functions';
import { createShopDeps, errorResponse } from '../lib/deps.ts';
import { handleShopEvent, type ShopEvent } from '../lib/shop.ts';
import { createStripe, readEnv } from '../lib/stripeGateway.ts';

// Receive the Checkout Session events from Stripe.
// A sale decreases the stock. An expired session ends its reservation.
export default async function stripeWebhook(
  request: Request,
): Promise<Response> {
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return errorResponse(400, 'missing_signature');
  }

  const stripe = createStripe();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await request.text(),
      signature,
      readEnv('STRIPE_WEBHOOK_SECRET'),
    );
  } catch (error) {
    console.error('The Stripe webhook signature is not valid.', error);
    return errorResponse(400, 'invalid_signature');
  }

  try {
    if (event.type.startsWith('checkout.session.')) {
      await handleShopEvent(createShopDeps(), event as ShopEvent);
    }
    return Response.json({ received: true });
  } catch (error) {
    // Status 500 makes Stripe send the event again later.
    console.error(`The Stripe event ${event.id} failed.`, error);
    return errorResponse(500, 'event_failed');
  }
}

export const config: Config = {
  path: '/api/stripe/webhook',
  method: 'POST',
};
