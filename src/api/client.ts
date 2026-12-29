import {
  BALL_SIZES,
  type BallCounts,
  type CheckoutRequest,
  type CheckoutResponse,
  type HealthResponse,
  type ShippingCountriesResponse,
  type ShippingQuoteResponse,
  type ShopProductsResponse,
} from './types.ts';

// The site and the functions use the same origin.
// Thus a relative path works in production, in previews, and in `netlify dev`.
const API_BASE = '/api';

export class ApiError extends Error {
  readonly status: number;
  // The JSON body of the response, or null when the body is not JSON.
  readonly body: unknown;

  constructor(path: string, status: number, body: unknown = null) {
    super(`The API request to ${path} failed with status ${status}.`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

// Send a request to an API path and parse the JSON response.
// Throw an ApiError when the response status is not 2xx.
export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { Accept: 'application/json', ...init?.headers },
  });

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new ApiError(path, response.status, body);
  }

  return (await response.json()) as T;
}

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health', { signal });
}

export function getShopProducts(
  signal?: AbortSignal,
): Promise<ShopProductsResponse> {
  return apiRequest<ShopProductsResponse>('/shop/products', { signal });
}

export function getShippingCountries(
  signal?: AbortSignal,
): Promise<ShippingCountriesResponse> {
  return apiRequest<ShippingCountriesResponse>('/shop/countries', { signal });
}

export function getShippingQuote(
  country: string,
  balls: BallCounts,
  signal?: AbortSignal,
): Promise<ShippingQuoteResponse> {
  const query = new URLSearchParams({ country });
  for (const size of BALL_SIZES) query.set(size, String(balls[size]));
  return apiRequest<ShippingQuoteResponse>(`/shop/shipping?${query}`, {
    signal,
  });
}

export function createCheckout(
  request: CheckoutRequest,
): Promise<CheckoutResponse> {
  return apiRequest<CheckoutResponse>('/shop/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
}
