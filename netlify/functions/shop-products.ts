import type { Config } from '@netlify/functions';
import type { ShopProductsResponse } from '../../src/api/types.ts';
import {
  SquareConfigError,
  loadShop,
  readSquareConfig,
  toShopProducts,
} from '../lib/square.ts';

// Return the products from the Square catalogue with their stock.
export default async function shopProducts(): Promise<Response> {
  try {
    const config = readSquareConfig(process.env);
    const { catalog, stock } = await loadShop(config);
    const body: ShopProductsResponse = {
      products: toShopProducts(catalog, stock, config.locationId),
    };
    return Response.json(body, {
      headers: { 'Cache-Control': 'public, max-age=60' },
    });
  } catch (error) {
    console.error(error);
    const status = error instanceof SquareConfigError ? 503 : 502;
    return Response.json({ error: 'The shop is not available.' }, { status });
  }
}

export const config: Config = {
  path: '/api/shop/products',
  method: 'GET',
};
