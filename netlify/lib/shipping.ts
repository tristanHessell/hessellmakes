import type { Ball, BallSize } from '../../src/api/types.ts';
import type { SquareCatalogObject } from './square.ts';

// The names of the custom attributes in the Square Dashboard.
// The Square API does not give the shipping weight field of an item.
// Thus the weight must be a custom attribute.
const SIZE_ATTRIBUTE = 'Ball Size';
const WEIGHT_ATTRIBUTE = 'Weight (g)';

// Reject a weight outside these limits, because it is probably a typing error.
// For example, 1 is a weight in kg.
// Do not increase the maximum above 5 kg.
// Australia Post then changes the domestic price with the distance.
const MIN_GRAMS = 100;
const MAX_GRAMS = 5000;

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

export function isBallWeight(grams: number): boolean {
  return Number.isInteger(grams) && grams >= MIN_GRAMS && grams <= MAX_GRAMS;
}

function toGrams(text: string | undefined): number | null {
  const grams = Math.ceil(Number(text?.trim() || NaN));
  return isBallWeight(grams) ? grams : null;
}

function attributeText(
  object: SquareCatalogObject,
  catalog: SquareCatalogObject[],
  attribute: string,
): string | undefined {
  for (const value of Object.values(object.custom_attribute_values ?? {})) {
    const definition = catalog.find(
      ({ id, type }) =>
        type === 'CUSTOM_ATTRIBUTE_DEFINITION' &&
        id === value.custom_attribute_definition_id,
    )?.custom_attribute_definition_data;
    const name = value.name ?? definition?.name;
    if (normalise(name) !== normalise(attribute)) continue;

    // A selection attribute holds an ID, and the definition holds its name.
    const selectionId = value.selection_uid_values?.[0];
    if (selectionId === undefined) {
      return value.number_value ?? value.string_value;
    }
    return definition?.selection_config?.allowed_selections?.find(
      ({ uid }) => uid === selectionId,
    )?.name;
  }
  return undefined;
}

// Read the size and the packed weight from the variation, or from its item.
// Return null when one of the values is missing or not valid.
export function readBall(
  item: SquareCatalogObject,
  variation: SquareCatalogObject,
  catalog: SquareCatalogObject[],
): Ball | null {
  const read = (attribute: string) =>
    attributeText(variation, catalog, attribute) ??
    attributeText(item, catalog, attribute);
  const size = toBallSize(read(SIZE_ATTRIBUTE));
  const grams = toGrams(read(WEIGHT_ATTRIBUTE));
  return size && grams ? { size, grams } : null;
}
