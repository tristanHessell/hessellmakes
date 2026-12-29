import { checkOrder, paymentLink } from './checkout.ts';
import { readBall } from './shipping.ts';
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
        { uid: 'UID-MINI', name: 'Mini' },
        { uid: 'UID-FULL', name: 'Full Size' },
      ],
    },
  },
};

type Attributes = SquareCatalogObject['custom_attribute_values'];

function weight(grams: string): Attributes {
  return { weight: { name: 'Weight (g)', number_value: grams } };
}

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

describe('readBall', () => {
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
    const { item, variation } = ball(
      { ...weight('980'), ...itemAttributes },
      variationAttributes,
    );
    expect(readBall(item, variation, [item, definition])).toEqual(
      expected && { size: expected, grams: 980 },
    );
  });

  it.each([
    ['a number', weight('450'), undefined, 450],
    ['a decimal number', weight('450.2'), undefined, 451],
    ['text', { w: { name: 'weight (G)', string_value: ' 450 ' } }, {}, 450],
    ['the variation first', weight('450'), weight('600'), 600],
    ['no weight', undefined, undefined, null],
    ['an empty weight', weight(''), undefined, null],
    ['a weight in kg', weight('1'), undefined, null],
    ['a weight above 5 kg', weight('5001'), undefined, null],
    ['text that is not a number', weight('450 g'), undefined, null],
  ])('reads the weight from %s', (_, itemWeight, variationWeight, grams) => {
    const { item, variation } = ball(
      { ...text('Mini'), ...itemWeight },
      variationWeight,
    );
    expect(readBall(item, variation, [item])).toEqual(
      grams && { size: 'mini', grams },
    );
  });
});

describe('checkOrder', () => {
  function tracked(
    id: string,
    uid: string,
    grams = '1000',
  ): SquareCatalogObject {
    const { item, variation } = ball({ ...selection(uid), ...weight(grams) });
    item.id = id;
    variation.id = `${id}-V`;
    variation.item_variation_data!.track_inventory = true;
    return item;
  }

  const catalog = [
    tracked('MINI', 'UID-MINI', '450'),
    tracked('FULL', 'UID-FULL'),
    tracked('NONE', 'UID-OTHER'),
    tracked('LIGHT', 'UID-MINI', ''),
    definition,
  ];
  const stock = new Map([
    ['MINI-V', 2],
    ['FULL-V', 1],
    ['NONE-V', 1],
    ['LIGHT-V', 1],
  ]);

  function check(items: [string, number][], counts = stock) {
    return checkOrder(
      items.map(([variationId, quantity]) => ({ variationId, quantity })),
      catalog,
      counts,
      LOCATION,
    );
  }

  it('lists the weights of the balls of each size', () => {
    expect(
      check([
        ['MINI-V', 2],
        ['FULL-V', 1],
      ]),
    ).toEqual({
      balls: { mini: [450, 450], fullSize: [1000] },
      subtotal: { amount: 75000, currency: 'AUD' },
    });
  });

  it('returns each item that the shop cannot sell', () => {
    expect(
      check([
        ['MINI-V', 1],
        ['FULL-V', 2],
        ['NONE-V', 1],
        ['LIGHT-V', 1],
        ['OTHER', 1],
      ]),
    ).toEqual({
      unavailable: [
        { variationId: 'FULL-V', quantity: 1 },
        { variationId: 'NONE-V', quantity: 0 },
        { variationId: 'LIGHT-V', quantity: 0 },
        { variationId: 'OTHER', quantity: 0 },
      ],
    });
    expect(check([['MINI-V', 1]], new Map())).toEqual({
      unavailable: [{ variationId: 'MINI-V', quantity: 0 }],
    });
  });
});

describe('paymentLink', () => {
  const items = [
    { variationId: 'MINI-V', quantity: 2 },
    { variationId: 'FULL-V', quantity: 1 },
  ];
  const shipping = { amount: 5010, currency: 'AUD' };

  it('creates one order with the shipping fee and the country', () => {
    expect(
      paymentLink({ items, country: 'NZ' }, shipping, null, LOCATION, REDIRECT),
    ).toEqual({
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
        shipping_fee: { name: 'Shipping to New Zealand', charge: shipping },
      },
      pre_populated_data: { buyer_address: { country: 'NZ' } },
    });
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
      { catalog_object_id: 'MINI-V', quantity: '2' },
      { catalog_object_id: 'FULL-V', quantity: '1' },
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

it('adds the size and the weight to a shop product', () => {
  const { item } = ball({ ...selection('UID-FULL'), ...weight('980') });
  const [product] = toShopProducts([item, definition], new Map(), LOCATION);
  expect(product.variations[0].ball).toEqual({
    size: 'fullSize',
    grams: 980,
  });
});
