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
    [{ mini: 1, fullSize: 0 }, [500]],
    [{ mini: 0, fullSize: 4 }, [4000]],
    [{ mini: 0, fullSize: 5 }, [4000, 1000]],
    [{ mini: 2, fullSize: 3 }, [4000]],
    [{ mini: 10, fullSize: 0 }, [3500, 1500]],
  ])('packs %j into parcels of %j grams', (balls, expected) => {
    expect(packParcels(balls)).toEqual(expected);
  });
});

describe('quoteShipping', () => {
  it('adds the price of each ball in Australia', async () => {
    const fetchSpy = mockServices((url) => [
      { code: 'AUS_PARCEL_EXPRESS', price: '20.00' },
      {
        code: 'AUS_PARCEL_REGULAR',
        price: url.searchParams.get('weight') === '1' ? '16.00' : '11.70',
      },
    ]);
    await expect(
      quoteShipping('key', 'AU', { mini: 2, fullSize: 1 }),
    ).resolves.toEqual({ amount: 3940, currency: 'AUD' });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('length=25&width=25&height=25&weight=1'),
      expect.objectContaining({
        headers: expect.objectContaining({ 'AUTH-KEY': 'key' }),
      }),
    );
  });

  it('uses the combined weight for another country', async () => {
    const fetchSpy = mockServices(() => [
      { code: AIR, price: '69.10' },
      { code: EXPRESS, price: '88.10' },
      { code: STANDARD, price: '71.10' },
    ]);
    await expect(
      quoteShipping('key', 'US', { mini: 0, fullSize: 2 }),
    ).resolves.toEqual({ amount: 7110, currency: 'AUD' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0][0])).toMatch(
      /country_code=US&weight=2$/,
    );
  });

  it('uses Express when the country has no Standard service', async () => {
    mockServices(() => ({ code: EXPRESS, price: '66.90' }));
    await expect(
      quoteShipping('key', 'BW', { mini: 0, fullSize: 1 }),
    ).resolves.toEqual({ amount: 6690, currency: 'AUD' });
  });

  it('returns null when the country has no service', async () => {
    mockServices(() => []);
    await expect(
      quoteShipping('key', 'RU', { mini: 1, fullSize: 0 }),
    ).resolves.toBeNull();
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
    await expect(
      quoteShipping('key', 'NZ', { mini: 1, fullSize: 0 }),
    ).rejects.toThrow(/Australia Post/);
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
  it('accepts a country and the ball counts', () => {
    expect(
      parseQuoteQuery(new URLSearchParams('country=NZ&mini=2&fullSize=0')),
    ).toEqual({ country: 'NZ', balls: { mini: 2, fullSize: 0 } });
  });

  it.each([
    '',
    'country=nz&mini=1&fullSize=0',
    'country=NZ&mini=1',
    'country=NZ&mini=0&fullSize=0',
    'country=NZ&mini=6&fullSize=5',
    'country=NZ&mini=-1&fullSize=2',
  ])('rejects "%s"', (query) => {
    expect(parseQuoteQuery(new URLSearchParams(query))).toBeNull();
  });
});
