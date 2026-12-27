import {
  AUSTRALIA,
  type BallCounts,
  type BallSize,
  type Money,
  type ShippingCountry,
} from '../../src/api/types.ts';

const BASE_URL = 'https://digitalapi.auspost.com.au/postage';

// The owner posts each order from Perth.
const ORIGIN_POSTCODE = '6000';

// Australia Post charges one price to all of Australia for a small parcel.
// Thus any destination postcode gives the correct price for one ball.
// Above 1 kg, the API also uses the volume, and the distance can matter.
// If a packed ball weighs more than 1 kg, ask the buyer for a postcode.
const DESTINATION_POSTCODE = '2000';

// Each ball has its own box, and the box is a cube.
// The weight includes the box and the packaging.
const BOXES: Record<BallSize, { side: number; grams: number }> = {
  mini: { side: 15, grams: 500 },
  fullSize: { side: 25, grams: 1000 },
};

// An international parcel can be 105 cm long and can weigh 20 kg.
// A row of boxes is the parcel shape that these limits permit.
// The API does not check the length, because it does not ask for it.
const MAX_LENGTH = 105;
const MAX_GRAMS = 20_000;

const DOMESTIC_SERVICES = ['AUS_PARCEL_REGULAR'];

// Use the first service that the country has. Each service has tracking.
// For example, Italy has only the courier service.
const INTERNATIONAL_SERVICES = [
  'INT_PARCEL_STD_OWN_PACKAGING',
  'INT_PARCEL_EXP_OWN_PACKAGING',
  'INT_PARCEL_COR_OWN_PACKAGING',
];

export class AusPostConfigError extends Error {}

interface Service {
  code: string;
  price: string;
}

interface ServicesResponse {
  // The API returns one object, not a list, when there is one service.
  services?: { service?: Service | Service[] };
}

interface CountriesResponse {
  countries: { country: { code: string; description: string }[] };
}

export function readAusPostKey(
  env: Record<string, string | undefined>,
): string {
  const apiKey = env.AUSPOST_API_KEY;
  if (!apiKey) throw new AusPostConfigError('Set AUSPOST_API_KEY.');
  return apiKey;
}

export function isCountryCode(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{2}$/.test(value);
}

async function ausPostRequest<T>(apiKey: string, path: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { 'AUTH-KEY': apiKey, Accept: 'application/json' },
    // Stop before the time limit of the Netlify function.
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(
      `Australia Post request ${path} failed with status ${response.status}: ${await response.text()}`,
    );
  }
  return (await response.json()) as T;
}

// Return the price in cents, or null when no permitted service is available.
async function priceParcel(
  apiKey: string,
  path: string,
  permitted: string[],
): Promise<number | null> {
  const { services } = await ausPostRequest<ServicesResponse>(apiKey, path);
  if (!services) {
    throw new Error(`Australia Post returned no service list for ${path}.`);
  }
  const available = [services.service ?? []].flat();
  for (const code of permitted) {
    const service = available.find((item) => item.code === code);
    if (!service) continue;
    const cents = Math.round(Number(service.price) * 100);
    if (!(cents > 0)) {
      throw new Error(`Australia Post returned a bad price for ${path}.`);
    }
    return cents;
  }
  return null;
}

// Put the boxes of an order into parcels, and return the parcel weights.
// Put the largest boxes in first, so the order uses fewer parcels.
export function packParcels({ mini, fullSize }: BallCounts): number[] {
  const boxes = [
    ...Array.from({ length: fullSize }, () => BOXES.fullSize),
    ...Array.from({ length: mini }, () => BOXES.mini),
  ];
  const parcels: { length: number; grams: number }[] = [];
  for (const { side, grams } of boxes) {
    const parcel = parcels.find(
      (item) =>
        item.length + side <= MAX_LENGTH && item.grams + grams <= MAX_GRAMS,
    );
    if (parcel) {
      parcel.length += side;
      parcel.grams += grams;
    } else {
      parcels.push({ length: side, grams });
    }
  }
  return parcels.map(({ grams }) => grams);
}

// Get the shipping price of an order from Australia Post.
// Return null when Australia Post does not deliver to the country.
export async function quoteShipping(
  apiKey: string,
  country: string,
  balls: BallCounts,
): Promise<Money | null> {
  // List each different parcel once, with the number of these parcels.
  const parcels = new Map<string, number>();
  const add = (path: string, count: number) =>
    parcels.set(path, (parcels.get(path) ?? 0) + count);

  if (country === AUSTRALIA) {
    // Post each ball alone, because a large parcel has a high cubic weight.
    for (const size of ['mini', 'fullSize'] as const) {
      if (balls[size] === 0) continue;
      const { side, grams } = BOXES[size];
      const query = new URLSearchParams({
        from_postcode: ORIGIN_POSTCODE,
        to_postcode: DESTINATION_POSTCODE,
        length: String(side),
        width: String(side),
        height: String(side),
        weight: String(grams / 1000),
      });
      add(`/parcel/domestic/service.json?${query}`, balls[size]);
    }
  } else {
    // The international price uses only the country and the weight.
    for (const grams of packParcels(balls)) {
      const query = new URLSearchParams({
        country_code: country,
        weight: String(grams / 1000),
      });
      add(`/parcel/international/service.json?${query}`, 1);
    }
  }

  const permitted =
    country === AUSTRALIA ? DOMESTIC_SERVICES : INTERNATIONAL_SERVICES;
  const prices = await Promise.all(
    [...parcels].map(async ([path, count]) => {
      const cents = await priceParcel(apiKey, path, permitted);
      return cents === null ? null : cents * count;
    }),
  );
  let amount = 0;
  for (const price of prices) {
    if (price === null) return null;
    amount += price;
  }
  return { amount, currency: 'AUD' };
}

// List the countries, with Australia first.
export async function listCountries(
  apiKey: string,
): Promise<ShippingCountry[]> {
  const { countries } = await ausPostRequest<CountriesResponse>(
    apiKey,
    '/country.json',
  );
  return [
    { code: AUSTRALIA, name: 'Australia' },
    ...countries.country
      .map(({ code, description }) => ({ code, name: description }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en')),
  ];
}
