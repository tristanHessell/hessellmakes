// The frontend and the Netlify Functions share these types.
// Keep each type the same as the JSON that its function returns.

export interface HealthResponse {
  status: 'ok';
}

// `available`: a visitor can start a checkout now.
// `reserved`: other visitors hold all the stock in open checkouts.
export type ShopProductStatus = 'available' | 'reserved';

export interface ShopProduct {
  /** The `id` of a ball in `src/data/soccerBalls.ts`. */
  ballId: string;
  /** The price in the smallest currency unit, for example cents. */
  unitAmount: number;
  /** The ISO currency code in lower case, for example `aud`. */
  currency: string;
  status: ShopProductStatus;
}

export interface ShopProductsResponse {
  products: ShopProduct[];
}

export interface CheckoutRequest {
  ballId: string;
}

export interface CheckoutResponse {
  /** The URL of the Stripe Checkout page. */
  url: string;
}

// The checkout function returns this body with status 409.
export interface CheckoutUnavailableResponse {
  error: 'sold_out' | 'reserved';
}

export interface ReleaseRequest {
  sessionId: string;
}
