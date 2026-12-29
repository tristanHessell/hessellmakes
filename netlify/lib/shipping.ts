import type { BallSize } from '../../src/api/types.ts';
import { findAttribute, normalise } from './attributes.ts';
import type { SquareCatalogObject } from './square.ts';

// The name of the custom attribute in the Square Dashboard.
const BALL_SIZE_ATTRIBUTE = 'Ball Size';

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

function ballSizeText(
  object: SquareCatalogObject,
  catalog: SquareCatalogObject[],
): string | undefined {
  const attribute = findAttribute(object, catalog, BALL_SIZE_ATTRIBUTE);
  if (!attribute) return undefined;

  // A selection attribute holds an ID, and the definition holds its name.
  const { value, definition } = attribute;
  const selectionId = value.selection_uid_values?.[0];
  if (selectionId === undefined) return value.string_value;
  return definition?.selection_config?.allowed_selections?.find(
    ({ uid }) => uid === selectionId,
  )?.name;
}

// Read the ball size from the variation, or from its item.
// Return null when the size is missing or unknown.
export function readBallSize(
  item: SquareCatalogObject,
  variation: SquareCatalogObject,
  catalog: SquareCatalogObject[],
): BallSize | null {
  return toBallSize(
    ballSizeText(variation, catalog) ?? ballSizeText(item, catalog),
  );
}
