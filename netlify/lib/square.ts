import type { ShopProduct, ShopVariation } from '../../src/api/types.ts';
import { readBallSize, shippingRates } from './shipping.ts';

// Square sends this API version in each request.
// Update it only after you test the shop against the new version.
export const SQUARE_VERSION = '2025-10-16';

export interface SquareConfig {
  accessToken: string;
  locationId: string;
  baseUrl: string;
}

export class SquareConfigError extends Error {}

export class SquareApiError extends Error {
  readonly status: number;

  constructor(path: string, status: number, detail: string) {
    super(`Square request ${path} failed with status ${status}: ${detail}`);
    this.name = 'SquareApiError';
    this.status = status;
  }
}

type Env = Record<string, string | undefined>;

// Read the Square settings from the environment variables.
// SQUARE_ENVIRONMENT selects the sandbox or the production API.
export function readSquareConfig(env: Env): SquareConfig {
  const accessToken = env.SQUARE_ACCESS_TOKEN;
  const locationId = env.SQUARE_LOCATION_ID;
  const environment = env.SQUARE_ENVIRONMENT ?? 'sandbox';
  if (!accessToken || !locationId) {
    throw new SquareConfigError(
      'Set SQUARE_ACCESS_TOKEN and SQUARE_LOCATION_ID.',
    );
  }
  if (environment !== 'sandbox' && environment !== 'production') {
    throw new SquareConfigError(
      'Set SQUARE_ENVIRONMENT to sandbox or production.',
    );
  }
  return {
    accessToken,
    locationId,
    baseUrl:
      environment === 'production'
        ? 'https://connect.squareup.com'
        : 'https://connect.squareupsandbox.com',
  };
}

export async function squareRequest<T>(
  config: SquareConfig,
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(`${config.baseUrl}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      'Square-Version': SQUARE_VERSION,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    throw new SquareApiError(path, response.status, await response.text());
  }
  return (await response.json()) as T;
}

// These interfaces hold only the Square fields that the shop uses.
export interface SquareCatalogObject {
  type: string;
  id: string;
  is_deleted?: boolean;
  present_at_all_locations?: boolean;
  present_at_location_ids?: string[];
  absent_at_location_ids?: string[];
  image_data?: { url?: string };
  custom_attribute_values?: Record<
    string,
    {
      name?: string;
      custom_attribute_definition_id?: string;
      string_value?: string;
      selection_uid_values?: string[];
    }
  >;
  custom_attribute_definition_data?: {
    name?: string;
    selection_config?: {
      allowed_selections?: { uid?: string; name?: string }[];
    };
  };
  item_data?: {
    name?: string;
    description_plaintext?: string;
    description?: string;
    image_ids?: string[];
    ecom_visibility?: string;
    is_archived?: boolean;
    variations?: SquareCatalogObject[];
  };
  item_variation_data?: {
    name?: string;
    price_money?: { amount: number; currency: string };
    track_inventory?: boolean;
    sellable?: boolean;
  };
}

interface CatalogListResponse {
  objects?: SquareCatalogObject[];
  cursor?: string;
}

interface InventoryCountsResponse {
  counts?: { catalog_object_id: string; state: string; quantity: string }[];
  cursor?: string;
}

export async function listCatalog(
  config: SquareConfig,
): Promise<SquareCatalogObject[]> {
  const objects: SquareCatalogObject[] = [];
  let cursor: string | undefined;
  do {
    const query = new URLSearchParams({
      types: 'ITEM,IMAGE,CUSTOM_ATTRIBUTE_DEFINITION',
    });
    if (cursor) query.set('cursor', cursor);
    const page = await squareRequest<CatalogListResponse>(
      config,
      `/v2/catalog/list?${query.toString()}`,
    );
    objects.push(...(page.objects ?? []));
    cursor = page.cursor;
  } while (cursor);
  return objects;
}

// Return the IN_STOCK quantity for each variation ID at the location.
export async function retrieveStock(
  config: SquareConfig,
  variationIds: string[],
): Promise<Map<string, number>> {
  const stock = new Map<string, number>();
  if (variationIds.length === 0) return stock;
  let cursor: string | undefined;
  do {
    const page = await squareRequest<InventoryCountsResponse>(
      config,
      '/v2/inventory/counts/batch-retrieve',
      {
        catalog_object_ids: variationIds,
        location_ids: [config.locationId],
        states: ['IN_STOCK'],
        cursor,
      },
    );
    for (const count of page.counts ?? []) {
      if (count.state === 'IN_STOCK') {
        stock.set(count.catalog_object_id, Number(count.quantity));
      }
    }
    cursor = page.cursor;
  } while (cursor);
  return stock;
}

export function isAtLocation(
  object: SquareCatalogObject,
  locationId: string,
): boolean {
  if (object.absent_at_location_ids?.includes(locationId)) return false;
  if (object.present_at_all_locations === false) {
    return object.present_at_location_ids?.includes(locationId) ?? false;
  }
  return true;
}

// Select the items that the online shop can sell.
export function sellableItems(
  objects: SquareCatalogObject[],
  locationId: string,
): SquareCatalogObject[] {
  return objects.filter(
    (object) =>
      object.type === 'ITEM' &&
      !object.is_deleted &&
      !object.item_data?.is_archived &&
      object.item_data?.ecom_visibility !== 'HIDDEN' &&
      isAtLocation(object, locationId),
  );
}

export function sellableVariations(
  item: SquareCatalogObject,
  locationId: string,
): SquareCatalogObject[] {
  return (item.item_data?.variations ?? []).filter(
    (variation) =>
      !variation.is_deleted &&
      variation.item_variation_data?.sellable !== false &&
      variation.item_variation_data?.price_money !== undefined &&
      isAtLocation(variation, locationId),
  );
}

// Convert the Square catalogue and stock counts to the shop products.
export function toShopProducts(
  objects: SquareCatalogObject[],
  stock: Map<string, number>,
  locationId: string,
): ShopProduct[] {
  const imageUrls = new Map<string, string>();
  for (const object of objects) {
    if (object.type === 'IMAGE' && object.image_data?.url) {
      imageUrls.set(object.id, object.image_data.url);
    }
  }

  return sellableItems(objects, locationId)
    .map((item) => {
      const variations: ShopVariation[] = sellableVariations(
        item,
        locationId,
      ).map((variation) => {
        const data = variation.item_variation_data!;
        const tracked = data.track_inventory === true;
        const size = readBallSize(item, variation, objects);
        const count = tracked ? (stock.get(variation.id) ?? 0) : null;
        return {
          id: variation.id,
          name: data.name ?? '',
          price: data.price_money
            ? {
                amount: data.price_money.amount,
                currency: data.price_money.currency,
              }
            : null,
          stock: count,
          available: count === null || count > 0,
          shipping: size ? shippingRates(size) : null,
        };
      });
      const imageId = item.item_data?.image_ids?.[0];
      return {
        id: item.id,
        name: item.item_data?.name ?? '',
        description:
          item.item_data?.description_plaintext ??
          item.item_data?.description ??
          '',
        imageUrl: imageId ? (imageUrls.get(imageId) ?? null) : null,
        variations,
      };
    })
    .filter((product) => product.variations.length > 0);
}
