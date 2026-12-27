import { createPaymentLinkBody } from './checkout.ts';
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

describe('createPaymentLinkBody', () => {
  it.each([
    ['UID-MINI', 'australia', 1, 1000],
    ['UID-MINI', 'international', 1, 1000],
    ['UID-FULL', 'australia', 1, 1500],
    ['UID-FULL', 'international', 1, 2500],
    ['UID-FULL', 'australia', 2, 3000],
  ] as const)(
    'charges %s to %s for %i as %i cents',
    (uid, region, quantity, amount) => {
      const { item } = ball(selection(uid));
      const body = createPaymentLinkBody(
        { variationId: 'A-V', quantity, region },
        [item, definition],
        LOCATION,
        REDIRECT,
      );
      expect(body).toEqual({
        order: {
          location_id: LOCATION,
          line_items: [
            { catalog_object_id: 'A-V', quantity: String(quantity) },
          ],
        },
        checkout_options: {
          redirect_url: REDIRECT,
          ask_for_shipping_address: true,
          shipping_fee: {
            name:
              region === 'australia'
                ? 'Shipping within Australia'
                : 'International shipping',
            charge: { amount, currency: 'AUD' },
          },
        },
        ...(region === 'australia' && {
          pre_populated_data: { buyer_address: { country: 'AU' } },
        }),
      });
    },
  );

  it.each([
    ['a ball without a size', 'A-V'],
    ['an unknown variation', 'OTHER'],
  ])('rejects %s', (_, variationId) => {
    const { item } = ball();
    expect(
      createPaymentLinkBody(
        { variationId, quantity: 1, region: 'australia' },
        [item, definition],
        LOCATION,
        REDIRECT,
      ),
    ).toBeNull();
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
