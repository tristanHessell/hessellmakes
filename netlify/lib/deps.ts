import { getStore } from '@netlify/blobs';
import type { ShopDeps } from './shop.ts';
import { createBlobStockStore } from './stockStore.ts';
import { createStripe, createStripeGateway } from './stripeGateway.ts';

// Create the real dependencies for a function request.
export function createShopDeps(): ShopDeps {
  return {
    gateway: createStripeGateway(createStripe()),
    // Strong consistency makes each read see the latest write.
    store: createBlobStockStore(
      getStore({ name: 'shop-stock', consistency: 'strong' }),
    ),
  };
}

export function errorResponse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

// The API returns live stock, so a CDN or a browser must not cache it.
export const NO_STORE = { 'Cache-Control': 'no-store' };
