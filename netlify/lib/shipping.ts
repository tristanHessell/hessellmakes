import type { BallSize } from '../../src/api/types.ts';
import type { SquareCatalogObject } from './square.ts';

// The name of the custom attribute in the Square Dashboard.
const BALL_SIZE_ATTRIBUTE = 'Ball Size';

// Ignore case, spaces, and punctuation, so "Size 5" equals "size-5".
function normalise(text: string | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function toBallSize(text: string | undefined): BallSize | null {
  // Square can still hold the old names, "Mini" and "Full Size".
  // Remove these 2 cases when each ball in Square has a new name.
  switch (normalise(text)) {
    case 'size-1':
    case 'mini':
      return 'size1';
    case 'size-5':
    case 'full-size':
      return 'size5';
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
