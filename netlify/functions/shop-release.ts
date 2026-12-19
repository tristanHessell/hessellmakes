import type { Config } from '@netlify/functions';
import type { ReleaseRequest } from '../../src/api/types.ts';
import { createShopDeps, errorResponse, NO_STORE } from '../lib/deps.ts';
import { releaseCheckout } from '../lib/shop.ts';

// End the reservation when a visitor leaves the Stripe Checkout page.
// Then another visitor can buy the ball at once.
export default async function shopRelease(request: Request): Promise<Response> {
  const body = (await request
    .json()
    .catch(() => null)) as Partial<ReleaseRequest> | null;
  const sessionId = body?.sessionId;
  if (
    typeof sessionId !== 'string' ||
    !/^cs_[A-Za-z0-9_]{1,200}$/.test(sessionId)
  ) {
    return errorResponse(400, 'invalid_session');
  }

  try {
    await releaseCheckout(createShopDeps(), sessionId);
    return Response.json({ released: true }, { headers: NO_STORE });
  } catch (error) {
    console.error('The release request failed.', error);
    return errorResponse(502, 'release_failed');
  }
}

export const config: Config = {
  path: '/api/shop/release',
  method: 'POST',
};
