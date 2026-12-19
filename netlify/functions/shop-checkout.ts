import type { Config } from '@netlify/functions';
import type {
  CheckoutRequest,
  CheckoutResponse,
  CheckoutUnavailableResponse,
} from '../../src/api/types.ts';
import { createShopDeps, errorResponse, NO_STORE } from '../lib/deps.ts';
import { createCheckout } from '../lib/shop.ts';

// Reserve a ball and return the URL of a Stripe Checkout page.
export default async function shopCheckout(
  request: Request,
): Promise<Response> {
  const body = (await request
    .json()
    .catch(() => null)) as Partial<CheckoutRequest> | null;
  const ballId = body?.ballId;
  if (typeof ballId !== 'string' || !/^[a-z0-9-]{1,100}$/.test(ballId)) {
    return errorResponse(400, 'invalid_ball');
  }

  try {
    const origin = new URL(request.url).origin;
    const result = await createCheckout(createShopDeps(), ballId, origin);
    if (!result.ok) {
      const unavailable: CheckoutUnavailableResponse = { error: result.error };
      return Response.json(unavailable, { status: 409, headers: NO_STORE });
    }
    const response: CheckoutResponse = { url: result.url };
    return Response.json(response, { headers: NO_STORE });
  } catch (error) {
    console.error('The checkout request failed.', error);
    return errorResponse(502, 'checkout_unavailable');
  }
}

export const config: Config = {
  path: '/api/shop/checkout',
  method: 'POST',
};
