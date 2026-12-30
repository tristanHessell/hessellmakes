import type { Config } from '@netlify/functions';
import { randomUUID } from 'node:crypto';
import {
  BALL_SIZES,
  type CheckoutResponse,
  type CheckoutUnavailableResponse,
} from '../../src/api/types.ts';
import { usDuty } from '../../src/utils/usDuty.ts';
import {
  SquareConfigError,
  loadShop,
  readSquareConfig,
  squareRequest,
} from '../lib/square.ts';
import {
  AusPostConfigError,
  quoteShipping,
  readAusPostKey,
} from '../lib/auspost.ts';
import {
  checkOrder,
  parseCheckoutRequest,
  paymentLink,
} from '../lib/checkout.ts';

interface PaymentLinkResponse {
  payment_link?: { url?: string };
}

// Create a Square payment link for all the items in the cart.
// Square takes the price from the catalogue, so the browser cannot set it.
// The server gets the shipping fee from Australia Post.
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
          'Send 1 to 10 items with a variationId and a quantity, and a country code.',
      },
      { status: 400 },
    );
  }

  try {
    const config = readSquareConfig(process.env);
    const { catalog, stock } = await loadShop(config);
    const order = checkOrder(checkout.items, catalog, stock, config.locationId);
    if ('unavailable' in order) {
      console.error(
        `These variations are not for sale, do not have enough stock, or have no valid Ball Size: ${order.unavailable.map(({ variationId }) => variationId).join(', ')}`,
      );
      const response: CheckoutUnavailableResponse = {
        error: 'Some items are not available online.',
        unavailable: order.unavailable,
      };
      return Response.json(response, { status: 409 });
    }
    // An order without balls has only digital items, so it has no shipping.
    const { balls, subtotal } = order;
    const needsShipping = BALL_SIZES.some((size) => balls[size] > 0);
    const shipping = needsShipping
      ? await quoteShipping(
          readAusPostKey(process.env),
          checkout.country,
          balls,
        )
      : null;
    if (needsShipping && !shipping) {
      return Response.json(
        { error: 'Australia Post does not deliver to this country.' },
        { status: 422 },
      );
    }
    // Return to the same origin, because the browser stores the cart for it.
    const { origin } = new URL(request.url);
    const result = await squareRequest<PaymentLinkResponse>(
      config,
      '/v2/online-checkout/payment-links',
      {
        idempotency_key: randomUUID(),
        ...paymentLink(
          checkout,
          shipping,
          needsShipping ? usDuty(checkout.country, subtotal) : null,
          config.locationId,
          `${origin}/shop?checkout=complete`,
        ),
      },
    );
    const checkoutUrl = result.payment_link?.url;
    if (!checkoutUrl) {
      throw new Error('Square did not return a payment link URL.');
    }
    const response: CheckoutResponse = { checkoutUrl };
    return Response.json(response);
  } catch (error) {
    console.error(error);
    const status =
      error instanceof SquareConfigError || error instanceof AusPostConfigError
        ? 503
        : 502;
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
