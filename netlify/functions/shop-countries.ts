import type { Config } from '@netlify/functions';
import type { ShippingCountriesResponse } from '../../src/api/types.ts';
import {
  AusPostConfigError,
  listCountries,
  readAusPostKey,
} from '../lib/auspost.ts';

// Return the countries that a buyer can select.
export default async function shopCountries(): Promise<Response> {
  try {
    const body: ShippingCountriesResponse = {
      countries: await listCountries(readAusPostKey(process.env)),
    };
    return Response.json(body, {
      headers: { 'Cache-Control': 'public, max-age=86400' },
    });
  } catch (error) {
    console.error(error);
    const status = error instanceof AusPostConfigError ? 503 : 502;
    return Response.json(
      { error: 'The country list is not available.' },
      { status },
    );
  }
}

export const config: Config = {
  path: '/api/shop/countries',
  method: 'GET',
};
