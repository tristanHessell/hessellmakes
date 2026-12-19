import type { Config } from '@netlify/functions';
import type { ShopProductsResponse } from '../../src/api/types.ts';
import { createShopDeps, errorResponse, NO_STORE } from '../lib/deps.ts';
import { listShopProducts } from '../lib/shop.ts';

// Return the balls that are in stock, with their prices.
export default async function shopProducts(): Promise<Response> {
  try {
    const body: ShopProductsResponse = {
      products: await listShopProducts(createShopDeps()),
    };
    return Response.json(body, { headers: NO_STORE });
  } catch (error) {
    console.error('The shop products request failed.', error);
    return errorResponse(502, 'shop_unavailable');
  }
}

export const config: Config = {
  path: '/api/shop/products',
  method: 'GET',
};
