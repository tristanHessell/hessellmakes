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

// The standard soccer ball sizes that the shop sells.
// The names are also the query parameters of the shipping quote.
export const BALL_SIZES = ['size1', 'size5'] as const;

export type BallSize = (typeof BALL_SIZES)[number];

// The number of balls of each size in an order.
export type BallCounts = Record<BallSize, number>;

export const NO_BALLS: Readonly<BallCounts> = { size1: 0, size5: 0 };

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
  // The value is null when Square has no valid ball size for the variation.
  // The shop sells a variation without a size only when it is digital.
  ballSize: BallSize | null;
  // A digital item has no shipping and no duty.
  digital: boolean;
  // The buyer describes the changes that they want on a custom ball.
  custom: boolean;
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

// The customisation text of one cart line can have this many characters.
export const MAX_CUSTOMISATION_LENGTH = 500;

export interface CheckoutItem {
  variationId: string;
  quantity: number;
  // The text that the buyer writes for a custom ball.
  customisation?: string;
}

// Two custom balls of one variation are on different lines when their text differs.
export function isSameLine(
  a: Omit<CheckoutItem, 'quantity'>,
  b: Omit<CheckoutItem, 'quantity'>,
): boolean {
  return a.variationId === b.variationId && a.customisation === b.customisation;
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
  // It is the total for the variation, not for one cart line.
  unavailable: CheckoutItem[];
}

export interface CheckoutResponse {
  checkoutUrl: string;
}
