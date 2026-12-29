import type { BallWeights } from '../../src/api/types.ts';
import {
  listCountries,
  packParcels,
  quoteShipping,
  readAusPostKey,
} from './auspost.ts';
import { parseQuoteQuery } from './quoteQuery.ts';

const STANDARD = 'INT_PARCEL_STD_OWN_PACKAGING';
const EXPRESS = 'INT_PARCEL_EXP_OWN_PACKAGING';
const AIR = 'INT_PARCEL_AIR_OWN_PACKAGING';

// Create an order with the usual weight of each ball.
function balls(mini: number, fullSize: number): BallWeights {
  return {
    mini: Array<number>(mini).fill(500),
    fullSize: Array<number>(fullSize).fill(1000),
  };
}

function mockServices(service: (url: URL) => unknown) {
  return vi
    .spyOn(window, 'fetch')
    .mockImplementation(async (input) =>
      Response.json({ services: { service: service(new URL(String(input))) } }),
    );
}

afterEach(() => vi.restoreAllMocks());

describe('packParcels', () => {
  it.each([
    [balls(1, 0), [500]],
    [balls(0, 4), [4000]],
    [balls(0, 5), [4000, 1000]],
    [balls(2, 3), [4000]],
    [balls(7, 3), [6500]],
    [balls(1, 4), [4000, 500]],
    [balls(10, 0), [5000]],
    // The weight of each ball changes the total.
    [{ mini: [450, 620], fullSize: [900] }, [1970]],
    // A parcel cannot weigh more than 20 kg.
    [{ mini: [5000, 5000], fullSize: [5000, 5000, 5000] }, [20000, 5000]],
  ])('packs %j into parcels of %j grams', (order, expected) => {
    expect(packParcels(order)).toEqual(expected);
  });
});

describe('quoteShipping', () => {
  it.each([
    [balls(1, 0), 1170, ['15x15x15 0.5']],
    [balls(2, 0), 1600, ['30x15x15 1']],
    [balls(3, 0), 2025, ['45x15x15 1.5']],
    [balls(4, 0), 2445, ['30x30x15 2']],
    [balls(10, 0), 6490, ['30x30x15 2', '30x15x15 1']],
    [balls(0, 2), 3200, ['25x25x25 1']],
    [balls(2, 1), 3200, ['30x15x15 1', '25x25x25 1']],
    [{ mini: [300, 700], fullSize: [] }, 1600, ['30x15x15 1']],
    // A box in Australia cannot weigh more than 5 kg.
    [
      { mini: [500, 4600], fullSize: [] },
      5170,
      ['15x15x15 4.6', '15x15x15 0.5'],
    ],
  ])('prices %j in Australia as %i cents', async (order, amount, boxes) => {
    const prices: Record<string, string> = {
      '0.5': '11.70',
      '1': '16.00',
      '1.5': '20.25',
      '2': '24.45',
      '4.6': '40.00',
    };
    const requests: string[] = [];
    const fetchSpy = mockServices(({ searchParams: query }) => {
      const weight = query.get('weight')!;
      const sides = ['length', 'width', 'height'].map((side) =>
        query.get(side),
      );
      requests.push(`${sides.join('x')} ${weight}`);
      return [
        { code: 'AUS_PARCEL_EXPRESS', price: '99.00' },
        { code: 'AUS_PARCEL_REGULAR', price: prices[weight] },
      ];
    });
    await expect(quoteShipping('key', 'AU', order)).resolves.toEqual({
      amount,
      currency: 'AUD',
    });
    expect(requests).toEqual(boxes);
    expect(fetchSpy.mock.calls[0][1]).toMatchObject({
      headers: { 'AUTH-KEY': 'key' },
    });
  });

  it('uses the combined weight for another country', async () => {
    const fetchSpy = mockServices(() => [
      { code: AIR, price: '69.10' },
      { code: EXPRESS, price: '88.10' },
      { code: STANDARD, price: '71.10' },
    ]);
    await expect(quoteShipping('key', 'US', balls(0, 2))).resolves.toEqual({
      amount: 7110,
      currency: 'AUD',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toMatch(
      /country_code=US&weight=2$/,
    );
  });

  it('uses Express when the country has no Standard service', async () => {
    mockServices(() => ({ code: EXPRESS, price: '66.90' }));
    await expect(quoteShipping('key', 'BW', balls(0, 1))).resolves.toEqual({
      amount: 6690,
      currency: 'AUD',
    });
  });

  it('returns null when the country has no service', async () => {
    mockServices(() => []);
    await expect(quoteShipping('key', 'RU', balls(1, 0))).resolves.toBeNull();
  });

  it.each([
    ['an error status', () => new Response('x', { status: 403 })],
    ['no service list', () => Response.json({ error: {} })],
    [
      'a bad price',
      () =>
        Response.json({ services: { service: { code: STANDARD, price: '' } } }),
    ],
  ])('throws for %s', async (_, response) => {
    vi.spyOn(window, 'fetch').mockImplementation(async () => response());
    await expect(quoteShipping('key', 'NZ', balls(1, 0))).rejects.toThrow(
      /Australia Post/,
    );
  });
});

it('lists the countries with Australia first', async () => {
  vi.spyOn(window, 'fetch').mockResolvedValue(
    Response.json({
      countries: {
        country: [
          { code: 'NZ', name: 'NEW ZEALAND', description: 'New Zealand' },
          { code: 'AF', name: 'AFGHANISTAN', description: 'Afghanistan' },
        ],
      },
    }),
  );
  await expect(listCountries('key')).resolves.toEqual([
    { code: 'AU', name: 'Australia' },
    { code: 'AF', name: 'Afghanistan' },
    { code: 'NZ', name: 'New Zealand' },
  ]);
});

it('throws when the API key is missing', () => {
  expect(() => readAusPostKey({})).toThrow(/AUSPOST_API_KEY/);
});

describe('parseQuoteQuery', () => {
  it('accepts a country and the ball weights', () => {
    expect(
      parseQuoteQuery(new URLSearchParams('country=NZ&mini=500,450&fullSize=')),
    ).toEqual({ country: 'NZ', balls: { mini: [500, 450], fullSize: [] } });
  });

  it.each([
    '',
    'country=nz&mini=500&fullSize=',
    'country=NZ&mini=500',
    'country=NZ&mini=&fullSize=',
    `country=NZ&mini=${Array(6).fill(500)}&fullSize=${Array(5).fill(1000)}`,
    'country=NZ&mini=-500&fullSize=1000',
    'country=NZ&mini=500,&fullSize=',
    'country=NZ&mini=99&fullSize=',
    'country=NZ&mini=&fullSize=5001',
  ])('rejects "%s"', (query) => {
    expect(parseQuoteQuery(new URLSearchParams(query))).toBeNull();
  });
});
