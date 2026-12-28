import { MAX_ORDER_QUANTITY, type BallCounts } from '../../src/api/types.ts';
import { isCountryCode } from './auspost.ts';

function readCount(value: string | null): number | null {
  return value !== null && /^\d{1,2}$/.test(value) ? Number(value) : null;
}

// Return a valid shipping query, or null for a bad query.
export function parseQuoteQuery(
  query: URLSearchParams,
): { country: string; balls: BallCounts } | null {
  const country = query.get('country');
  const mini = readCount(query.get('mini'));
  const fullSize = readCount(query.get('fullSize'));
  if (!isCountryCode(country) || mini === null || fullSize === null) {
    return null;
  }
  const total = mini + fullSize;
  if (total < 1 || total > MAX_ORDER_QUANTITY) return null;
  return { country, balls: { mini, fullSize } };
}
