import type { Config } from '@netlify/functions';
import type { ShippingQuoteResponse } from '../../src/api/types.ts';
import {
  AusPostConfigError,
  quoteShipping,
  readAusPostKey,
} from '../lib/auspost.ts';
import { parseQuoteQuery } from '../lib/quoteQuery.ts';

// Return the shipping price that the cart shows.
// The checkout function calculates the price again from the Square catalogue.
export default async function shopShipping(
  request: Request,
): Promise<Response> {
  const query = parseQuoteQuery(new URL(request.url).searchParams);
  if (!query) {
    return Response.json(
      { error: 'Send a country code and 1 to 10 balls.' },
      { status: 400 },
    );
  }
  try {
    const body: ShippingQuoteResponse = {
      shipping: await quoteShipping(
        readAusPostKey(process.env),
        query.country,
        query.balls,
      ),
    };
    return Response.json(body, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    });
  } catch (error) {
    console.error(error);
    const status = error instanceof AusPostConfigError ? 503 : 502;
    return Response.json(
      { error: 'The shipping price is not available.' },
      { status },
    );
  }
}

export const config: Config = {
  path: '/api/shop/shipping',
  method: 'GET',
};
