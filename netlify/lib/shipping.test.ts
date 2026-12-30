import type { CheckoutItem } from '../../src/api/types.ts';
import { checkOrder, paymentLink } from './checkout.ts';
import { readBallSize } from './shipping.ts';
import { toShopProducts, type SquareCatalogObject } from './square.ts';

const LOCATION = 'LOC1';
const REDIRECT = 'https://example.com/shop?checkout=complete';

const definition: SquareCatalogObject = {
  type: 'CUSTOM_ATTRIBUTE_DEFINITION',
  id: 'DEF1',
  custom_attribute_definition_data: {
    name: 'Ball Size',
    selection_config: {
      allowed_selections: [
        { uid: 'UID-1', name: 'Size 1' },
        { uid: 'UID-5', name: 'Size 5' },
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
    ['a selection on the item', selection('UID-1'), undefined, 'size1'],
    ['a selection on the item', selection('UID-5'), undefined, 'size5'],
    ['text on the item', text('Size 5'), undefined, 'size5'],
    ['text in a different case', text('size-5 '), undefined, 'size5'],
    ['the variation first', text('Size 5'), text('Size 1'), 'size1'],
    ['an old size name', text('Full Size'), undefined, null],
    ['an unknown selection', selection('UID-OTHER'), undefined, null],
    ['a size that the shop does not sell', text('Size 3'), undefined, null],
    ['no attribute', undefined, undefined, null],
  ])('reads %s', (_, itemAttributes, variationAttributes, expected) => {
    const { item, variation } = ball(itemAttributes, variationAttributes);
    expect(readBallSize(item, variation, [item, definition])).toBe(expected);
  });
});

describe('checkOrder', () => {
  function tracked(id: string, uid: string): SquareCatalogObject {
    const { item, variation } = ball(selection(uid));
    item.id = id;
    variation.id = `${id}-V`;
    variation.item_variation_data!.track_inventory = true;
    return item;
  }

  function digital(id: string, attributes?: Attributes): SquareCatalogObject {
    const { item, variation } = ball(attributes);
    item.id = id;
    item.item_data!.product_type = 'DIGITAL';
    variation.id = `${id}-V`;
    return item;
  }

  const catalog = [
    digital('DIGITAL'),
    digital('DIGITAL-SIZE1', selection('UID-1')),
    tracked('SIZE1', 'UID-1'),
    tracked('SIZE5', 'UID-5'),
    tracked('NONE', 'UID-OTHER'),
    definition,
  ];
  const stock = new Map([
    ['SIZE1-V', 2],
    ['SIZE5-V', 1],
    ['NONE-V', 1],
  ]);

  function check(items: [string, number][], counts = stock) {
    return checkOrder(
      items.map(([variationId, quantity]) => ({ variationId, quantity })),
      catalog,
      counts,
      LOCATION,
    );
  }

  it('counts the balls of each size', () => {
    expect(
      check([
        ['SIZE1-V', 2],
        ['SIZE5-V', 1],
      ]),
    ).toEqual({
      balls: { size1: 2, size5: 1 },
      subtotal: { amount: 75000, currency: 'AUD' },
    });
  });

  it('does not count digital items, also when they have a ball size', () => {
    expect(
      check([
        ['DIGITAL-V', 1],
        ['DIGITAL-SIZE1-V', 1],
      ]),
    ).toEqual({
      balls: { size1: 0, size5: 0 },
      subtotal: { amount: 0, currency: 'AUD' },
    });
    expect(
      check([
        ['DIGITAL-SIZE1-V', 1],
        ['SIZE5-V', 1],
      ]),
    ).toEqual({
      balls: { size1: 0, size5: 1 },
      subtotal: { amount: 25000, currency: 'AUD' },
    });
  });

  it('adds the lines of one variation before it checks the stock', () => {
    const [first, second] = ['Red', 'Blue'].map((customisation) => ({
      variationId: 'SIZE1-V',
      quantity: 1,
      customisation,
    }));
    const order = (items: CheckoutItem[]) =>
      checkOrder(items, catalog, stock, LOCATION);
    expect(order([first, second])).toMatchObject({ balls: { size1: 2 } });
    expect(order([first, { ...second, quantity: 2 }])).toEqual({
      unavailable: [{ variationId: 'SIZE1-V', quantity: 2 }],
    });
  });

  it('returns each item that the shop cannot sell', () => {
    expect(
      check([
        ['SIZE1-V', 1],
        ['SIZE5-V', 2],
        ['NONE-V', 1],
        ['OTHER', 1],
      ]),
    ).toEqual({
      unavailable: [
        { variationId: 'SIZE5-V', quantity: 1 },
        { variationId: 'NONE-V', quantity: 0 },
        { variationId: 'OTHER', quantity: 0 },
      ],
    });
    expect(check([['SIZE1-V', 1]], new Map())).toEqual({
      unavailable: [{ variationId: 'SIZE1-V', quantity: 0 }],
    });
  });
});

describe('paymentLink', () => {
  const items = [
    { variationId: 'SIZE1-V', quantity: 2 },
    { variationId: 'SIZE5-V', quantity: 1 },
  ];
  const shipping = { amount: 5010, currency: 'AUD' };

  it('creates one order with the shipping fee and the country', () => {
    expect(
      paymentLink({ items, country: 'NZ' }, shipping, null, LOCATION, REDIRECT),
    ).toEqual({
      order: {
        location_id: LOCATION,
        line_items: [
          { catalog_object_id: 'SIZE1-V', quantity: '2' },
          { catalog_object_id: 'SIZE5-V', quantity: '1' },
        ],
      },
      checkout_options: {
        redirect_url: REDIRECT,
        ask_for_shipping_address: true,
        shipping_fee: { name: 'Shipping to New Zealand', charge: shipping },
      },
      pre_populated_data: { buyer_address: { country: 'NZ' } },
    });
  });

  it('does not ask for an address when there is no shipping', () => {
    const link = paymentLink(
      { items, country: 'AU' },
      null,
      null,
      LOCATION,
      REDIRECT,
    );
    expect(link.checkout_options).toEqual({
      redirect_url: REDIRECT,
      ask_for_shipping_address: false,
    });
    expect(link).not.toHaveProperty('pre_populated_data');
  });

  it('sends the customisation text as the note of its ball', () => {
    const [ball, other] = items;
    const link = paymentLink(
      { items: [{ ...ball, customisation: 'Red' }, other], country: 'AU' },
      shipping,
      null,
      LOCATION,
      REDIRECT,
    );
    expect(link.order.line_items).toEqual([
      { catalog_object_id: 'SIZE1-V', quantity: '2', note: 'Red' },
      { catalog_object_id: 'SIZE5-V', quantity: '1' },
    ]);
  });

  it('adds the US duty as a line item', () => {
    const duty = { amount: 10313, currency: 'AUD' };
    const link = paymentLink(
      { items, country: 'US' },
      shipping,
      duty,
      LOCATION,
      REDIRECT,
    );
    expect(link.order.line_items).toEqual([
      { catalog_object_id: 'SIZE1-V', quantity: '2' },
      { catalog_object_id: 'SIZE5-V', quantity: '1' },
      { name: 'US duty', quantity: '1', base_price_money: duty },
    ]);
  });

  it('does not send a country code that is not an ISO code', () => {
    const link = paymentLink(
      { items, country: 'KV' },
      shipping,
      null,
      LOCATION,
      REDIRECT,
    );
    expect(link).not.toHaveProperty('pre_populated_data');
  });
});

it.each([
  ['DIGITAL', true],
  ['REGULAR', false],
])('reads the product type %s', (productType, expected) => {
  const { item } = ball();
  item.item_data!.product_type = productType;
  const [product] = toShopProducts([item], new Map(), LOCATION);
  expect(product.variations[0].digital).toBe(expected);
});

it('adds the ball size to a shop product', () => {
  const { item } = ball(selection('UID-5'));
  const [product] = toShopProducts([item, definition], new Map(), LOCATION);
  expect(product.variations[0].ballSize).toBe('size5');
});

it.each([
  ['on for the item', true, undefined, true],
  ['on for the variation', undefined, true, true],
  ['off', false, false, false],
  ['not set', undefined, undefined, false],
])('reads a Custom toggle that is %s', (_, onItem, onVariation, expected) => {
  const toggle = (value?: boolean): Attributes =>
    value === undefined
      ? undefined
      : { 'Square:def': { name: 'Custom', boolean_value: value } };
  const { item } = ball(toggle(onItem), toggle(onVariation));
  const [product] = toShopProducts([item], new Map(), LOCATION);
  expect(product.variations[0].custom).toBe(expected);
});
