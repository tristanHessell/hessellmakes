import {
  BALL_SIZES,
  MAX_ORDER_QUANTITY,
  NO_BALLS,
  type BallCounts,
} from '../../src/api/types.ts';
import { isCountryCode } from './auspost.ts';

function readCount(value: string | null): number | null {
  return value !== null && /^\d{1,2}$/.test(value) ? Number(value) : null;
}

// Return a valid shipping query, or null for a bad query.
export function parseQuoteQuery(
  query: URLSearchParams,
): { country: string; balls: BallCounts } | null {
  const country = query.get('country');
  if (!isCountryCode(country)) return null;
  const balls: BallCounts = { ...NO_BALLS };
  let total = 0;
  for (const size of BALL_SIZES) {
    const count = readCount(query.get(size));
    if (count === null) return null;
    balls[size] = count;
    total += count;
  }
  if (total < 1 || total > MAX_ORDER_QUANTITY) return null;
  return { country, balls };
}
