import type {
  Money,
  ShippingRates,
  ShippingRegion,
} from '../../src/api/types.ts';
import { totalShipping } from '../../src/api/shipping.ts';
import type { SquareCatalogObject } from './square.ts';

export type BallSize = 'mini' | 'fullSize';

// The name of the custom attribute in the Square Dashboard.
const BALL_SIZE_ATTRIBUTE = 'Ball Size';

// These rates are for one ball, in cents.
const RATES: Record<BallSize, Record<ShippingRegion, number>> = {
  mini: { australia: 1000, international: 2000 },
  fullSize: { australia: 1500, international: 2500 },
};

const FEE_NAMES: Record<ShippingRegion, string> = {
  australia: 'Shipping within Australia',
  international: 'International shipping',
};

// Ignore case, spaces, and punctuation, so "Full Size" equals "full-size".
function normalise(text: string | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[^a-z]+/g, '-')
    .replace(/^-|-$/g, '');
}

function toBallSize(text: string | undefined): BallSize | null {
  switch (normalise(text)) {
    case 'mini':
      return 'mini';
    case 'full-size':
      return 'fullSize';
    default:
      return null;
  }
}

function attributeText(
  object: SquareCatalogObject,
  catalog: SquareCatalogObject[],
): string | undefined {
  for (const value of Object.values(object.custom_attribute_values ?? {})) {
    const definition = catalog.find(
      ({ id, type }) =>
        type === 'CUSTOM_ATTRIBUTE_DEFINITION' &&
        id === value.custom_attribute_definition_id,
    )?.custom_attribute_definition_data;
    const name = value.name ?? definition?.name;
    if (normalise(name) !== normalise(BALL_SIZE_ATTRIBUTE)) continue;

    // A selection attribute holds an ID, and the definition holds its name.
    const selectionId = value.selection_uid_values?.[0];
    if (selectionId === undefined) return value.string_value;
    return definition?.selection_config?.allowed_selections?.find(
      ({ uid }) => uid === selectionId,
    )?.name;
  }
  return undefined;
}

// Read the ball size from the variation, or from its item.
// Return null when the size is missing or unknown.
export function readBallSize(
  item: SquareCatalogObject,
  variation: SquareCatalogObject,
  catalog: SquareCatalogObject[],
): BallSize | null {
  return toBallSize(
    attributeText(variation, catalog) ?? attributeText(item, catalog),
  );
}

export function shippingRates(size: BallSize): ShippingRates {
  const { australia, international } = RATES[size];
  return {
    australia: { amount: australia, currency: 'AUD' },
    international: { amount: international, currency: 'AUD' },
  };
}

// Create the Square shipping fee for all the balls in an order.
export function shippingFee(
  sizes: BallSize[],
  region: ShippingRegion,
): { name: string; charge: Money } {
  return {
    name: FEE_NAMES[region],
    charge: totalShipping(sizes.map((size) => shippingRates(size)[region])),
  };
}
