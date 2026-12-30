import {
  readSquareConfig,
  toShopProducts,
  type SquareCatalogObject,
} from './square.ts';
import { parseCheckoutRequest } from './checkout.ts';

const LOCATION = 'LOC1';

function item(
  id: string,
  overrides: Partial<NonNullable<SquareCatalogObject['item_data']>> = {},
): SquareCatalogObject {
  return {
    type: 'ITEM',
    id,
    item_data: {
      name: `Ball ${id}`,
      description_plaintext: 'Hand-stitched',
      image_ids: ['IMG1'],
      variations: [
        {
          type: 'ITEM_VARIATION',
          id: `${id}-V`,
          item_variation_data: {
            name: 'Regular',
            price_money: { amount: 25000, currency: 'AUD' },
            track_inventory: true,
          },
        },
      ],
      ...overrides,
    },
  };
}

describe('readSquareConfig', () => {
  it('uses the sandbox API by default', () => {
    expect(
      readSquareConfig({
        SQUARE_ACCESS_TOKEN: 'token',
        SQUARE_LOCATION_ID: LOCATION,
      }).baseUrl,
    ).toBe('https://connect.squareupsandbox.com');
  });

  it('uses the production API when the environment is production', () => {
    expect(
      readSquareConfig({
        SQUARE_ACCESS_TOKEN: 'token',
        SQUARE_LOCATION_ID: LOCATION,
        SQUARE_ENVIRONMENT: 'production',
      }).baseUrl,
    ).toBe('https://connect.squareup.com');
  });

  it('throws when a setting is missing', () => {
    expect(() => readSquareConfig({})).toThrow(/SQUARE_ACCESS_TOKEN/);
  });
});

describe('toShopProducts', () => {
  const image: SquareCatalogObject = {
    type: 'IMAGE',
    id: 'IMG1',
    image_data: { url: 'https://example.com/ball.webp' },
  };

  it('maps the items, images, prices, and stock', () => {
    const products = toShopProducts(
      [item('A'), image],
      new Map([['A-V', 2]]),
      LOCATION,
    );
    expect(products).toEqual([
      {
        id: 'A',
        name: 'Ball A',
        description: 'Hand-stitched',
        imageUrl: 'https://example.com/ball.webp',
        variations: [
          {
            id: 'A-V',
            name: 'Regular',
            price: { amount: 25000, currency: 'AUD' },
            stock: 2,
            available: true,
            ballSize: null,
            digital: false,
            custom: false,
          },
        ],
      },
    ]);
  });

  it('marks a tracked variation with no stock as not available', () => {
    const [product] = toShopProducts([item('A')], new Map(), LOCATION);
    expect(product.variations[0]).toMatchObject({
      stock: 0,
      available: false,
    });
  });

  it('removes hidden, archived, deleted, and absent items', () => {
    const absent = item('D');
    absent.absent_at_location_ids = [LOCATION];
    const deleted = item('E');
    deleted.is_deleted = true;
    const products = toShopProducts(
      [
        item('B', { ecom_visibility: 'HIDDEN' }),
        item('C', { is_archived: true }),
        absent,
        deleted,
      ],
      new Map(),
      LOCATION,
    );
    expect(products).toEqual([]);
  });
});

describe('settings for one location', () => {
  function overridden(override: object) {
    const ball = item('A');
    ball.item_data!.variations![0].item_variation_data = {
      name: 'Regular',
      price_money: { amount: 25000, currency: 'AUD' },
      location_overrides: [
        { location_id: 'OTHER', sold_out: true },
        { location_id: LOCATION, ...override },
      ],
    };
    return toShopProducts([ball], new Map([['A-V', 1]]), LOCATION)[0]
      .variations[0];
  }

  it('reads the stock when only the location tracks it', () => {
    expect(overridden({ track_inventory: true })).toMatchObject({
      stock: 1,
      available: true,
    });
  });

  it('reads the sold-out setting and the price of the location', () => {
    expect(
      overridden({
        sold_out: true,
        price_money: { amount: 100, currency: 'AUD' },
      }),
    ).toMatchObject({
      stock: null,
      available: false,
      price: { amount: 100, currency: 'AUD' },
    });
  });
});

describe('parseCheckoutRequest', () => {
  const country = 'AU';

  it('accepts a request with 2 items', () => {
    const request = {
      items: [
        { variationId: 'ABC_1', quantity: 2 },
        { variationId: 'DEF', quantity: 1 },
      ],
      country,
    };
    expect(parseCheckoutRequest(request)).toEqual(request);
  });

  it('accepts a variation twice when the customisation text differs', () => {
    const red = { variationId: 'A', quantity: 1, customisation: 'Red' };
    const request = {
      items: [red, { ...red, customisation: 'Blue' }],
      country,
    };
    expect(parseCheckoutRequest(request)).toEqual(request);
    expect(parseCheckoutRequest({ items: [red, red], country })).toBeNull();
  });

  it.each(['', ' ', 5, 'x'.repeat(501)])(
    'rejects the customisation text %j',
    (customisation) => {
      const items = [{ variationId: 'A', quantity: 1, customisation }];
      expect(parseCheckoutRequest({ items, country })).toBeNull();
    },
  );

  it.each([
    null,
    {},
    { items: [], country },
    { items: {}, country },
    { items: [null], country },
    { items: [{ variationId: 'A', quantity: 0 }], country },
    { items: [{ variationId: 'A', quantity: 11 }], country },
    { items: [{ variationId: 'A', quantity: 1.5 }], country },
    { items: [{ variationId: 'A B', quantity: 1 }], country },
    { items: [{ variationId: 'A', quantity: '1' }], country },
    {
      items: [
        { variationId: 'A', quantity: 1 },
        { variationId: 'A', quantity: 1 },
      ],
      country,
    },
    {
      items: [
        { variationId: 'A', quantity: 6 },
        { variationId: 'B', quantity: 5 },
      ],
      country,
    },
    { items: [{ variationId: 'A', quantity: 1 }] },
    { items: [{ variationId: 'A', quantity: 1 }], country: 'moon' },
  ])('rejects %j', (body) => {
    expect(parseCheckoutRequest(body)).toBeNull();
  });
});
