import {
  MAX_CUSTOMISATION_LENGTH,
  MAX_ORDER_QUANTITY,
  isSameLine,
  NO_BALLS,
  type BallCounts,
  type CheckoutItem,
  type CheckoutRequest,
  type Money,
} from '../../src/api/types.ts';
import { isCountryCode } from './auspost.ts';
import { readBallSize } from './shipping.ts';
import {
  isDigital,
  sellableItems,
  sellableVariations,
  settingsAtLocation,
  stockAtLocation,
  type SquareCatalogObject,
} from './square.ts';

function parseItem(value: unknown): CheckoutItem | null {
  if (typeof value !== 'object' || value === null) return null;
  const { variationId, quantity, customisation } = value as Record<
    string,
    unknown
  >;
  if (
    typeof variationId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,192}$/.test(variationId)
  ) {
    return null;
  }
  if (
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < 1
  ) {
    return null;
  }
  if (customisation === undefined) return { variationId, quantity };
  if (
    typeof customisation !== 'string' ||
    customisation.trim() === '' ||
    customisation.length > MAX_CUSTOMISATION_LENGTH
  ) {
    return null;
  }
  return { variationId, quantity, customisation };
}

// Return a valid checkout request, or null for a bad request body.
export function parseCheckoutRequest(body: unknown): CheckoutRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { items, country } = body as Record<string, unknown>;
  if (!isCountryCode(country)) return null;
  if (!Array.isArray(items) || items.length === 0) return null;
  if (items.length > MAX_ORDER_QUANTITY) return null;

  const validItems: CheckoutItem[] = [];
  for (const value of items) {
    const item = parseItem(value);
    if (!item) return null;
    if (validItems.some((other) => isSameLine(other, item))) return null;
    validItems.push(item);
  }
  const total = validItems.reduce((sum, { quantity }) => sum + quantity, 0);
  if (total > MAX_ORDER_QUANTITY) return null;
  return { items: validItems, country };
}

// Count the balls of each size in an order, and add their prices.
// Do not include digital items, because they have no shipping and no duty.
// Return the available quantities when the shop cannot supply each item.
export function checkOrder(
  items: CheckoutItem[],
  catalog: SquareCatalogObject[],
  stock: Map<string, number>,
  locationId: string,
): { balls: BallCounts; subtotal: Money } | { unavailable: CheckoutItem[] } {
  const forSale = new Map(
    sellableItems(catalog, locationId).flatMap((item) =>
      sellableVariations(item, locationId).map((variation) => [
        variation.id,
        { item, variation },
      ]),
    ),
  );
  // Custom balls can put a variation on more than one line.
  // Compare the total of each variation with the stock.
  const quantities = new Map<string, number>();
  for (const { variationId, quantity } of items) {
    quantities.set(variationId, (quantities.get(variationId) ?? 0) + quantity);
  }
  const unavailable: CheckoutItem[] = [];
  const balls: BallCounts = { ...NO_BALLS };
  const subtotal: Money = { amount: 0, currency: 'AUD' };
  for (const [variationId, quantity] of quantities) {
    const match = forSale.get(variationId);
    const digital = match !== undefined && isDigital(match.item);
    const size = match && readBallSize(match.item, match.variation, catalog);
    const price =
      match && settingsAtLocation(match.variation, locationId).price;
    const level = match && stockAtLocation(match.variation, stock, locationId);
    if ((!size && !digital) || !price || !level || level.soldOut) {
      unavailable.push({ variationId, quantity: 0 });
      continue;
    }
    if (level.count !== null && level.count < quantity) {
      unavailable.push({ variationId, quantity: level.count });
      continue;
    }
    if (!size || digital) continue;
    balls[size] += quantity;
    subtotal.amount += price.amount * quantity;
  }
  return unavailable.length > 0 ? { unavailable } : { balls, subtotal };
}

// Create the body of a Square payment link.
// The shipping is null when the order has only digital items.
export function paymentLink(
  { items, country }: CheckoutRequest,
  shipping: Money | null,
  duty: Money | null,
  locationId: string,
  redirectUrl: string,
) {
  // Australia Post uses some codes that are not ISO codes, for example KV.
  // Square rejects these codes, so the buyer selects the country there.
  const countryName = new Intl.DisplayNames('en', {
    type: 'region',
    fallback: 'none',
  }).of(country);
  return {
    order: {
      location_id: locationId,
      line_items: [
        // The note gives the owner the customisation text of the buyer.
        ...items.map(({ variationId, quantity, customisation }) => ({
          catalog_object_id: variationId,
          quantity: String(quantity),
          ...(customisation && { note: customisation }),
        })),
        // The duty is not in the catalogue, so send its name and amount.
        ...(duty
          ? [{ name: 'US duty', quantity: '1', base_price_money: duty }]
          : []),
      ],
    },
    checkout_options: {
      redirect_url: redirectUrl,
      ask_for_shipping_address: shipping !== null,
      // The name shows the country, so the owner can compare the address.
      ...(shipping && {
        shipping_fee: {
          name: `Shipping to ${countryName ?? country}`,
          charge: shipping,
        },
      }),
    },
    // Square shows this country first, but the buyer can change it.
    ...(shipping &&
      countryName && { pre_populated_data: { buyer_address: { country } } }),
  };
}
