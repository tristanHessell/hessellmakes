import { MAX_ORDER_QUANTITY, type BallWeights } from '../../src/api/types.ts';
import { isCountryCode } from './auspost.ts';
import { isBallWeight } from './shipping.ts';

// Read a list of weights in grams, for example "500,450".
function readWeights(value: string | null): number[] | null {
  if (value === null) return null;
  if (value === '') return [];
  const weights = value
    .split(',')
    .map((text) => (/^\d+$/.test(text) ? Number(text) : NaN));
  return weights.every(isBallWeight) ? weights : null;
}

// Return a valid shipping query, or null for a bad query.
export function parseQuoteQuery(
  query: URLSearchParams,
): { country: string; balls: BallWeights } | null {
  const country = query.get('country');
  const mini = readWeights(query.get('mini'));
  const fullSize = readWeights(query.get('fullSize'));
  if (!isCountryCode(country) || mini === null || fullSize === null) {
    return null;
  }
  const total = mini.length + fullSize.length;
  if (total < 1 || total > MAX_ORDER_QUANTITY) return null;
  return { country, balls: { mini, fullSize } };
}
