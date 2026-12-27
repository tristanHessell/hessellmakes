import type { Config } from '@netlify/functions';
import { randomUUID } from 'node:crypto';
import type {
  CheckoutResponse,
  CheckoutUnavailableResponse,
} from '../../src/api/types.ts';
import {
  SquareConfigError,
  loadShop,
  readSquareConfig,
  squareRequest,
} from '../lib/square.ts';
import { parseCheckoutRequest, planCheckout } from '../lib/checkout.ts';

interface PaymentLinkResponse {
  payment_link?: { url?: string };
}

// Create a Square payment link for all the items in the cart.
// Square takes the price from the catalogue, so the browser cannot set it.
// The server sets the shipping fee from the ball sizes and the region.
// Square checkout does not reserve stock.
export default async function shopCheckout(
  request: Request,
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Send a JSON body.' }, { status: 400 });
  }
  const checkout = parseCheckoutRequest(body);
  if (!checkout) {
    return Response.json(
      {
        error:
          'Send 1 to 10 items with a variationId and a quantity, and a shipping region.',
      },
      { status: 400 },
    );
  }

  try {
    const config = readSquareConfig(process.env);
    const { catalog, stock } = await loadShop(config);
    // Return to the same origin, because the browser stores the cart for it.
    const { origin } = new URL(request.url);
    const plan = planCheckout(
      checkout,
      catalog,
      stock,
      config.locationId,
      `${origin}/shop2?checkout=complete`,
    );
    if (plan.unavailable) {
      console.error(
        `These variations are not for sale, do not have enough stock, or have no valid Ball Size: ${plan.unavailable.map(({ variationId }) => variationId).join(', ')}`,
      );
      const response: CheckoutUnavailableResponse = {
        error: 'Some items are not available online.',
        unavailable: plan.unavailable,
      };
      return Response.json(response, { status: 409 });
    }
    const result = await squareRequest<PaymentLinkResponse>(
      config,
      '/v2/online-checkout/payment-links',
      { idempotency_key: randomUUID(), ...plan.paymentLink },
    );
    const checkoutUrl = result.payment_link?.url;
    if (!checkoutUrl) {
      throw new Error('Square did not return a payment link URL.');
    }
    const response: CheckoutResponse = { checkoutUrl };
    return Response.json(response);
  } catch (error) {
    console.error(error);
    const status = error instanceof SquareConfigError ? 503 : 502;
    return Response.json(
      { error: 'The checkout is not available.' },
      { status },
    );
  }
}

export const config: Config = {
  path: '/api/shop/checkout',
  method: 'POST',
};
