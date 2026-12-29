import type { SquareCatalogObject } from './square.ts';

// The name of the toggle attribute in the Square Dashboard.
const CUSTOM_ATTRIBUTE = 'Custom';

// Ignore case, spaces, and punctuation, so "Size 5" equals "size-5".
export function normalise(text: string | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Find a custom attribute of an item or a variation by its name.
export function findAttribute(
  object: SquareCatalogObject,
  catalog: SquareCatalogObject[],
  attributeName: string,
) {
  for (const value of Object.values(object.custom_attribute_values ?? {})) {
    const definition = catalog.find(
      ({ id, type }) =>
        type === 'CUSTOM_ATTRIBUTE_DEFINITION' &&
        id === value.custom_attribute_definition_id,
    )?.custom_attribute_definition_data;
    const name = value.name ?? definition?.name;
    if (normalise(name) === normalise(attributeName)) {
      return { value, definition };
    }
  }
  return undefined;
}

// Return true when the toggle is on for the variation or for its item.
export function readCustom(
  item: SquareCatalogObject,
  variation: SquareCatalogObject,
  catalog: SquareCatalogObject[],
): boolean {
  return [item, variation].some(
    (object) =>
      findAttribute(object, catalog, CUSTOM_ATTRIBUTE)?.value.boolean_value ===
      true,
  );
}
