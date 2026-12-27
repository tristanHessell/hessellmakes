import { shippingRegions, type CheckoutRequest } from '../../src/api/types.ts';
import { readBallSize, shippingFee } from './shipping.ts';
import {
  sellableItems,
  sellableVariations,
  type SquareCatalogObject,
} from './square.ts';

export const MAX_QUANTITY = 10;

// Return a valid checkout request, or null for a bad request body.
export function parseCheckoutRequest(body: unknown): CheckoutRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { variationId, quantity, region } = body as Record<string, unknown>;
  if (
    typeof variationId !== 'string' ||
    !/^[A-Za-z0-9_-]{1,192}$/.test(variationId)
  ) {
    return null;
  }
  if (
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > MAX_QUANTITY
  ) {
    return null;
  }
  const validRegion = shippingRegions.find((value) => value === region);
  if (!validRegion) return null;
  return { variationId, quantity, region: validRegion };
}

// Create the order and the checkout options for a Square payment link.
// Return null when the shop cannot sell or ship the variation.
export function createPaymentLinkBody(
  { variationId, quantity, region }: CheckoutRequest,
  catalog: SquareCatalogObject[],
  locationId: string,
  redirectUrl: string,
) {
  for (const item of sellableItems(catalog, locationId)) {
    const variation = sellableVariations(item, locationId).find(
      ({ id }) => id === variationId,
    );
    if (!variation) continue;
    const size = readBallSize(item, variation, catalog);
    if (!size) return null;
    return {
      order: {
        location_id: locationId,
        line_items: [
          { catalog_object_id: variationId, quantity: String(quantity) },
        ],
      },
      checkout_options: {
        redirect_url: redirectUrl,
        ask_for_shipping_address: true,
        shipping_fee: shippingFee(size, region, quantity),
      },
      // Square shows this country first, but the buyer can change it.
      ...(region === 'australia' && {
        pre_populated_data: { buyer_address: { country: 'AU' } },
      }),
    };
  }
  return null;
}
