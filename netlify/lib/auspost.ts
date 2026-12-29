import {
  AUSTRALIA,
  type BallSize,
  type BallWeights,
  type Money,
  type ShippingCountry,
} from '../../src/api/types.ts';

const BASE_URL = 'https://digitalapi.auspost.com.au/postage';

// The owner posts each order from Perth.
const ORIGIN_POSTCODE = '6000';

// Australia Post charges one price to all of Australia for a small parcel.
// Each box in DOMESTIC_BOXES is small: its cubic weight is 5 kg or less.
// MAX_DOMESTIC_GRAMS keeps the actual weight of each box below the same limit.
// The cubic weight in kg is the volume in cubic metres multiplied by 250.
// Thus any destination postcode gives the correct price.
// For a larger box, the price changes with the distance.
// Then the cart must ask the buyer for a postcode.
const DESTINATION_POSTCODE = '2000';

// The space for one ball is a cube with this side in cm.
const SIDES: Record<BallSize, number> = { mini: 15, fullSize: 25 };

// The box dimensions in cm for each order in Australia.
// The position in the list is the number of balls in the box, minus 1.
// One box for 2 full size balls costs more than 2 boxes to a distant address.
// Thus each full size ball has its own box.
const DOMESTIC_BOXES: Record<BallSize, [number, number, number][]> = {
  mini: [
    [15, 15, 15],
    [30, 15, 15],
    [45, 15, 15],
    [30, 30, 15],
  ],
  fullSize: [[25, 25, 25]],
};
const MAX_DOMESTIC_GRAMS = 5000;

// An international parcel can be 105 cm long, with a girth of 140 cm.
// The API does not check these limits, because it does not ask for the size.
// The balls go in layers along the length of the parcel.
// A layer is 1 full size ball, or 4 mini balls in a 30 cm square.
// The widest layer has a girth of 120 cm.
const MAX_LENGTH = 105;
const MAX_INTERNATIONAL_GRAMS = 20000;
const MINIS_IN_LAYER = 4;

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

// Put balls into groups, with the heaviest balls first.
// Each group has a maximum number of balls and a maximum total weight.
// The same balls always give the same groups, in any order.
function groupBalls(
  weights: number[],
  maxCount: number,
  maxGrams: number,
): { count: number; grams: number }[] {
  const groups: { count: number; grams: number }[] = [];
  for (const grams of weights.toSorted((a, b) => b - a)) {
    const group = groups.find(
      (item) => item.count < maxCount && item.grams + grams <= maxGrams,
    );
    if (group) {
      group.count += 1;
      group.grams += grams;
    } else {
      groups.push({ count: 1, grams });
    }
  }
  return groups;
}

// Put the balls of an order into parcels, and return the parcel weights.
// Put the full size balls in first, and then fill the space with mini balls.
export function packParcels({ mini, fullSize }: BallWeights): number[] {
  const parcels = groupBalls(
    fullSize,
    Math.floor(MAX_LENGTH / SIDES.fullSize),
    MAX_INTERNATIONAL_GRAMS,
  ).map(({ count, grams }) => ({
    grams,
    space: miniSpace(MAX_LENGTH - count * SIDES.fullSize),
  }));
  for (const grams of mini.toSorted((a, b) => b - a)) {
    let parcel = parcels.find(
      (item) => item.space > 0 && item.grams + grams <= MAX_INTERNATIONAL_GRAMS,
    );
    if (!parcel) {
      parcel = { grams: 0, space: miniSpace(MAX_LENGTH) };
      parcels.push(parcel);
    }
    parcel.grams += grams;
    parcel.space -= 1;
  }
  return parcels.map(({ grams }) => grams);
}

// Return the number of mini balls that fit in this length of a parcel.
function miniSpace(length: number): number {
  return Math.floor(length / SIDES.mini) * MINIS_IN_LAYER;
}

// Get the shipping price of an order from Australia Post.
// Return null when Australia Post does not deliver to the country.
export async function quoteShipping(
  apiKey: string,
  country: string,
  balls: BallWeights,
): Promise<Money | null> {
  // List each different parcel once, with the number of these parcels.
  const parcels = new Map<string, number>();
  const add = (path: string) => parcels.set(path, (parcels.get(path) ?? 0) + 1);

  if (country === AUSTRALIA) {
    for (const size of ['mini', 'fullSize'] as const) {
      const boxes = DOMESTIC_BOXES[size];
      for (const { count, grams } of groupBalls(
        balls[size],
        boxes.length,
        MAX_DOMESTIC_GRAMS,
      )) {
        const [length, width, height] = boxes[count - 1];
        const query = new URLSearchParams({
          from_postcode: ORIGIN_POSTCODE,
          to_postcode: DESTINATION_POSTCODE,
          length: String(length),
          width: String(width),
          height: String(height),
          weight: String(grams / 1000),
        });
        add(`/parcel/domestic/service.json?${query}`);
      }
    }
  } else {
    // The international price uses only the country and the weight.
    for (const grams of packParcels(balls)) {
      const query = new URLSearchParams({
        country_code: country,
        weight: String(grams / 1000),
      });
      add(`/parcel/international/service.json?${query}`);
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
