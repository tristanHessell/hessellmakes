import type {
  CheckoutRequest,
  CheckoutResponse,
  HealthResponse,
  ShopProductsResponse,
} from './types.ts';

// The site and the functions use the same origin.
// Thus a relative path works in production, in previews, and in `netlify dev`.
const API_BASE = '/api';

export class ApiError extends Error {
  readonly status: number;

  constructor(path: string, status: number) {
    super(`The API request to ${path} failed with status ${status}.`);
    this.name = 'ApiError';
    this.status = status;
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
    throw new ApiError(path, response.status);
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

export function createCheckout(
  request: CheckoutRequest,
): Promise<CheckoutResponse> {
  return apiRequest<CheckoutResponse>('/shop/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
}
