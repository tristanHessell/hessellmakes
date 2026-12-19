import type {
  CheckoutRequest,
  CheckoutResponse,
  CheckoutUnavailableResponse,
  HealthResponse,
  ReleaseRequest,
  ShopProductsResponse,
} from './types.ts';

// The site and the functions use the same origin.
// Thus a relative path works in production, in previews, and in `netlify dev`.
const API_BASE = '/api';

export class ApiError extends Error {
  readonly status: number;

  readonly body: unknown;

  constructor(path: string, status: number, body?: unknown) {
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
    const body: unknown = await response.json().catch(() => undefined);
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

function postJson<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function startCheckout(
  request: CheckoutRequest,
): Promise<CheckoutResponse> {
  return postJson<CheckoutResponse>('/shop/checkout', request);
}

// Return the reason when the API refuses a checkout with status 409.
export function checkoutUnavailableReason(
  error: unknown,
): CheckoutUnavailableResponse['error'] | null {
  if (!(error instanceof ApiError) || error.status !== 409) {
    return null;
  }
  const body = error.body as Partial<CheckoutUnavailableResponse> | undefined;
  return body?.error === 'reserved' ? 'reserved' : 'sold_out';
}

export function releaseCheckout(request: ReleaseRequest): Promise<void> {
  return postJson<void>('/shop/release', request).then(() => undefined);
}
