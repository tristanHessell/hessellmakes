import type { CheckoutRequest } from '../../src/api/types.ts';

export const MAX_QUANTITY = 10;

// Return a valid checkout request, or null for a bad request body.
export function parseCheckoutRequest(body: unknown): CheckoutRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { variationId, quantity } = body as Record<string, unknown>;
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
  return { variationId, quantity };
}
