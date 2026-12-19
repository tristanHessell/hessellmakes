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

export interface ShopVariation {
  id: string;
  name: string;
  price: Money | null;
  // The value is null when Square does not track stock for the variation.
  stock: number | null;
  available: boolean;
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

export interface CheckoutRequest {
  variationId: string;
  quantity: number;
}

export interface CheckoutResponse {
  checkoutUrl: string;
}
