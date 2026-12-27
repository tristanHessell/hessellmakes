import {
  MAX_ORDER_QUANTITY,
  shippingRegions,
  type CheckoutItem,
  type CheckoutRequest,
} from '../../src/api/types.ts';
import { readBallSize, shippingFee, type BallSize } from './shipping.ts';
import {
  sellableItems,
  sellableVariations,
  stockAtLocation,
  type SquareCatalogObject,
} from './square.ts';

function parseItem(value: unknown): CheckoutItem | null {
  if (typeof value !== 'object' || value === null) return null;
  const { variationId, quantity } = value as Record<string, unknown>;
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
  return { variationId, quantity };
}

// Return a valid checkout request, or null for a bad request body.
export function parseCheckoutRequest(body: unknown): CheckoutRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { items, region } = body as Record<string, unknown>;
  const validRegion = shippingRegions.find((value) => value === region);
  if (!validRegion || !Array.isArray(items) || items.length === 0) return null;
  if (items.length > MAX_ORDER_QUANTITY) return null;

  const validItems: CheckoutItem[] = [];
  for (const value of items) {
    const item = parseItem(value);
    if (!item) return null;
    // A repeated ID can pass the stock check of each line, so reject it.
    if (validItems.some(({ variationId }) => variationId === item.variationId))
      return null;
    validItems.push(item);
  }
  const total = validItems.reduce((sum, { quantity }) => sum + quantity, 0);
  if (total > MAX_ORDER_QUANTITY) return null;
  return { items: validItems, region: validRegion };
}

// Create the order and the checkout options for a Square payment link.
// Return the available quantities when the shop cannot supply each item.
export function planCheckout(
  { items, region }: CheckoutRequest,
  catalog: SquareCatalogObject[],
  stock: Map<string, number>,
  locationId: string,
  redirectUrl: string,
) {
  const forSale = new Map(
    sellableItems(catalog, locationId).flatMap((item) =>
      sellableVariations(item, locationId).map((variation) => [
        variation.id,
        { item, variation },
      ]),
    ),
  );
  const unavailable: CheckoutItem[] = [];
  const sizes: BallSize[] = [];
  for (const { variationId, quantity } of items) {
    const match = forSale.get(variationId);
    const size = match && readBallSize(match.item, match.variation, catalog);
    const level = match && stockAtLocation(match.variation, stock, locationId);
    if (!size || !level || level.soldOut) {
      unavailable.push({ variationId, quantity: 0 });
      continue;
    }
    if (level.count !== null && level.count < quantity) {
      unavailable.push({ variationId, quantity: level.count });
      continue;
    }
    for (let ball = 0; ball < quantity; ball += 1) sizes.push(size);
  }
  if (unavailable.length > 0) return { unavailable };

  return {
    paymentLink: {
      order: {
        location_id: locationId,
        line_items: items.map(({ variationId, quantity }) => ({
          catalog_object_id: variationId,
          quantity: String(quantity),
        })),
      },
      checkout_options: {
        redirect_url: redirectUrl,
        ask_for_shipping_address: true,
        shipping_fee: shippingFee(sizes, region),
      },
      // Square shows this country first, but the buyer can change it.
      ...(region === 'australia' && {
        pre_populated_data: { buyer_address: { country: 'AU' } },
      }),
    },
  };
}
