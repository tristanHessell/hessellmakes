// The frontend and the Netlify Functions share these types.
// Keep each type the same as the JSON that its function returns.

export interface HealthResponse {
  status: 'ok';
}

export interface Money {
  // The amount in the smallest currency unit, for example cents.
  amount: number;
  currency: string;
}

export const shippingRegions = ['australia', 'international'] as const;

export type ShippingRegion = (typeof shippingRegions)[number];

export type ShippingRates = Record<ShippingRegion, Money>;

export interface ShopVariation {
  id: string;
  name: string;
  price: Money | null;
  // The value is null when Square does not track stock for the variation.
  stock: number | null;
  available: boolean;
  // The value is null when Square has no valid ball size for the variation.
  // The shop does not sell a variation without shipping rates.
  shipping: ShippingRates | null;
}

export interface ShopProduct {
  id: string;
  name: string;
  description: string;
  imageUrl: string | null;
  variations: ShopVariation[];
}

export interface ShopProductsResponse {
  products: ShopProduct[];
}

// One order can hold this number of balls.
export const MAX_ORDER_QUANTITY = 10;

export interface CheckoutItem {
  variationId: string;
  quantity: number;
}

export interface CheckoutRequest {
  items: CheckoutItem[];
  region: ShippingRegion;
}

// The checkout returns this body with status 409.
export interface CheckoutUnavailableResponse {
  error: string;
  // The quantity is the number of balls that the buyer can still order.
  unavailable: CheckoutItem[];
}

export interface CheckoutResponse {
  checkoutUrl: string;
}
