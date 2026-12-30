import type { ShopProduct, ShopVariation } from '../../src/api/types.ts';
import { readCustom } from './attributes.ts';
import { readBallSize } from './shipping.ts';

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
      boolean_value?: boolean;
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
    product_type?: string;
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
    location_overrides?: {
      location_id?: string;
      price_money?: { amount: number; currency: string };
      track_inventory?: boolean;
      sold_out?: boolean;
    }[];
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

// Return the variation settings that apply at the location.
// A location setting takes precedence over the general setting.
export function settingsAtLocation(
  variation: SquareCatalogObject,
  locationId: string,
) {
  const data = variation.item_variation_data;
  const override = data?.location_overrides?.find(
    ({ location_id }) => location_id === locationId,
  );
  return {
    price: override?.price_money ?? data?.price_money,
    tracked: override?.track_inventory ?? data?.track_inventory ?? false,
    soldOut: override?.sold_out ?? false,
  };
}

// The count is null when Square does not track the stock of the variation.
export function stockAtLocation(
  variation: SquareCatalogObject,
  stock: Map<string, number>,
  locationId: string,
): { count: number | null; soldOut: boolean } {
  const { tracked, soldOut } = settingsAtLocation(variation, locationId);
  const count = tracked ? (stock.get(variation.id) ?? 0) : null;
  return { count, soldOut: soldOut || (count !== null && count <= 0) };
}

// Square sets the product type when the owner creates the item.
export function isDigital(item: SquareCatalogObject): boolean {
  return item.item_data?.product_type === 'DIGITAL';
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
      settingsAtLocation(variation, locationId).price !== undefined &&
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
        const { price } = settingsAtLocation(variation, locationId);
        const { count, soldOut } = stockAtLocation(
          variation,
          stock,
          locationId,
        );
        return {
          id: variation.id,
          name: variation.item_variation_data?.name ?? '',
          price: price
            ? { amount: price.amount, currency: price.currency }
            : null,
          stock: count,
          available: !soldOut,
          ballSize: readBallSize(item, variation, objects),
          digital: isDigital(item),
          custom: readCustom(item, variation, objects),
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

// Read the full catalogue, and the stock of each variation for sale.
export async function loadShop(config: SquareConfig): Promise<{
  catalog: SquareCatalogObject[];
  stock: Map<string, number>;
}> {
  const catalog = await listCatalog(config);
  const variationIds = sellableItems(catalog, config.locationId).flatMap(
    (item) => sellableVariations(item, config.locationId).map(({ id }) => id),
  );
  return { catalog, stock: await retrieveStock(config, variationIds) };
}
