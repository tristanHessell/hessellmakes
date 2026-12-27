import type { Config } from '@netlify/functions';
import { randomUUID } from 'node:crypto';
import type { CheckoutResponse } from '../../src/api/types.ts';
import {
  SquareConfigError,
  listCatalog,
  readSquareConfig,
  squareRequest,
} from '../lib/square.ts';
import {
  createPaymentLinkBody,
  parseCheckoutRequest,
} from '../lib/checkout.ts';

interface PaymentLinkResponse {
  payment_link?: { url?: string };
}

// Create a Square payment link for one product variation.
// Square takes the price from the catalogue, so the browser cannot set it.
// The server sets the shipping fee from the ball size and the region.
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
          'Send a variationId, a quantity from 1 to 10, and a shipping region.',
      },
      { status: 400 },
    );
  }

  try {
    const config = readSquareConfig(process.env);
    const origin = process.env.URL ?? new URL(request.url).origin;
    const paymentLink = createPaymentLinkBody(
      checkout,
      await listCatalog(config),
      config.locationId,
      `${origin}/shop2?checkout=complete`,
    );
    if (!paymentLink) {
      console.error(
        `Variation ${checkout.variationId} is not for sale or has no valid Ball Size.`,
      );
      return Response.json(
        { error: 'This ball is not available online.' },
        { status: 409 },
      );
    }
    const result = await squareRequest<PaymentLinkResponse>(
      config,
      '/v2/online-checkout/payment-links',
      { idempotency_key: randomUUID(), ...paymentLink },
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
