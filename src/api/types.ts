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

export type BallSize = 'mini' | 'fullSize';

export interface Ball {
  size: BallSize;
  // The weight in grams, with the box and the packaging.
  grams: number;
}

// The weight in grams of each ball in an order, in a list for each size.
export type BallWeights = Record<BallSize, number[]>;

// The country code that Australia Post and Square use for Australia.
export const AUSTRALIA = 'AU';

export interface ShippingCountry {
  // The Australia Post code, which is the ISO code for almost all countries.
  code: string;
  name: string;
}

export interface ShippingCountriesResponse {
  countries: ShippingCountry[];
}

export interface ShippingQuoteResponse {
  // The value is null when Australia Post does not deliver to the country.
  shipping: Money | null;
}

export interface ShopVariation {
  id: string;
  name: string;
  price: Money | null;
  // The value is null when Square does not track stock for the variation.
  stock: number | null;
  available: boolean;
  // The value is null when Square has no valid size or weight for the ball.
  // The shop does not sell a ball without these values.
  ball: Ball | null;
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
  // The code of the country that receives the order.
  country: string;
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
