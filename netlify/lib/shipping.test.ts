import { planCheckout } from './checkout.ts';
import { readBallSize } from './shipping.ts';
import { toShopProducts, type SquareCatalogObject } from './square.ts';

const LOCATION = 'LOC1';
const REDIRECT = 'https://example.com/shop2?checkout=complete';

const definition: SquareCatalogObject = {
  type: 'CUSTOM_ATTRIBUTE_DEFINITION',
  id: 'DEF1',
  custom_attribute_definition_data: {
    name: 'Ball Size',
    selection_config: {
      allowed_selections: [
        { uid: 'UID-MINI', name: 'Mini' },
        { uid: 'UID-FULL', name: 'Full Size' },
      ],
    },
  },
};

type Attributes = SquareCatalogObject['custom_attribute_values'];

function selection(uid: string): Attributes {
  return {
    'Square:abc': {
      name: 'Ball Size',
      custom_attribute_definition_id: 'DEF1',
      selection_uid_values: [uid],
    },
  };
}

function text(value: string): Attributes {
  return { ball_size: { name: 'Ball Size', string_value: value } };
}

function ball(
  itemAttributes?: Attributes,
  variationAttributes?: Attributes,
): { item: SquareCatalogObject; variation: SquareCatalogObject } {
  const variation: SquareCatalogObject = {
    type: 'ITEM_VARIATION',
    id: 'A-V',
    custom_attribute_values: variationAttributes,
    item_variation_data: { price_money: { amount: 25000, currency: 'AUD' } },
  };
  const item: SquareCatalogObject = {
    type: 'ITEM',
    id: 'A',
    custom_attribute_values: itemAttributes,
    item_data: { name: 'Ball A', variations: [variation] },
  };
  return { item, variation };
}

describe('readBallSize', () => {
  it.each([
    ['a selection on the item', selection('UID-MINI'), undefined, 'mini'],
    ['a selection on the item', selection('UID-FULL'), undefined, 'fullSize'],
    ['text on the item', text('Full Size'), undefined, 'fullSize'],
    ['text in a different case', text('full-size '), undefined, 'fullSize'],
    ['the variation first', text('Full Size'), text('Mini'), 'mini'],
    ['an unknown selection', selection('UID-OTHER'), undefined, null],
    ['unknown text', text('Medium'), undefined, null],
    ['no attribute', undefined, undefined, null],
  ])('reads %s', (_, itemAttributes, variationAttributes, expected) => {
    const { item, variation } = ball(itemAttributes, variationAttributes);
    expect(readBallSize(item, variation, [item, definition])).toBe(expected);
  });
});

describe('planCheckout', () => {
  function tracked(id: string, uid: string): SquareCatalogObject {
    const { item, variation } = ball(selection(uid));
    item.id = id;
    variation.id = `${id}-V`;
    variation.item_variation_data!.track_inventory = true;
    return item;
  }

  const catalog = [
    tracked('MINI', 'UID-MINI'),
    tracked('FULL', 'UID-FULL'),
    tracked('NONE', 'UID-OTHER'),
    definition,
  ];
  const stock = new Map([
    ['MINI-V', 2],
    ['FULL-V', 1],
    ['NONE-V', 1],
  ]);

  function plan(
    items: [string, number][],
    region: 'australia' | 'international' = 'australia',
    counts = stock,
  ) {
    return planCheckout(
      {
        items: items.map(([variationId, quantity]) => ({
          variationId,
          quantity,
        })),
        region,
      },
      catalog,
      counts,
      LOCATION,
      REDIRECT,
    );
  }

  it('creates one order with the sum of the shipping fees', () => {
    expect(
      plan([
        ['MINI-V', 2],
        ['FULL-V', 1],
      ]),
    ).toEqual({
      paymentLink: {
        order: {
          location_id: LOCATION,
          line_items: [
            { catalog_object_id: 'MINI-V', quantity: '2' },
            { catalog_object_id: 'FULL-V', quantity: '1' },
          ],
        },
        checkout_options: {
          redirect_url: REDIRECT,
          ask_for_shipping_address: true,
          shipping_fee: {
            name: 'Shipping within Australia',
            charge: { amount: 3500, currency: 'AUD' },
          },
        },
        pre_populated_data: { buyer_address: { country: 'AU' } },
      },
    });
  });

  it.each([
    ['MINI-V', 'australia', 1000],
    ['MINI-V', 'international', 2000],
    ['FULL-V', 'australia', 1500],
    ['FULL-V', 'international', 2500],
  ] as const)('charges %s to %s as %i cents', (id, region, amount) => {
    const { paymentLink } = plan([[id, 1]], region);
    expect(paymentLink?.checkout_options.shipping_fee.charge.amount).toBe(
      amount,
    );
    expect(paymentLink && 'pre_populated_data' in paymentLink).toBe(
      region === 'australia',
    );
  });

  it('returns each item that the shop cannot sell', () => {
    expect(
      plan([
        ['MINI-V', 1],
        ['FULL-V', 2],
        ['NONE-V', 1],
        ['OTHER', 1],
      ]),
    ).toEqual({
      unavailable: [
        { variationId: 'FULL-V', quantity: 1 },
        { variationId: 'NONE-V', quantity: 0 },
        { variationId: 'OTHER', quantity: 0 },
      ],
    });
    expect(plan([['MINI-V', 1]], 'australia', new Map())).toEqual({
      unavailable: [{ variationId: 'MINI-V', quantity: 0 }],
    });
  });
});

it('adds the shipping rates to a shop product', () => {
  const { item } = ball(selection('UID-FULL'));
  const [product] = toShopProducts([item, definition], new Map(), LOCATION);
  expect(product.variations[0].shipping).toEqual({
    australia: { amount: 1500, currency: 'AUD' },
    international: { amount: 2500, currency: 'AUD' },
  });
});
