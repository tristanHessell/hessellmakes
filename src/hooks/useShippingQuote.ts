import { useEffect, useState } from 'react';
import { getShippingQuote } from '../api/client';
import type { BallCounts, Money } from '../api/types';

export type ShippingQuote =
  | { status: 'loading' }
  | { status: 'error' }
  // Australia Post does not deliver to the country.
  | { status: 'undeliverable' }
  | { status: 'ready'; shipping: Money };

// Get the shipping price each time the country or the balls change.
// Do not send a request when the order has no balls.
export function useShippingQuote(
  country: string,
  { size1, size5 }: BallCounts,
): { quote: ShippingQuote; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const key = `${country}/${size1}/${size5}/${attempt}`;
  const [result, setResult] = useState<{ key: string; quote: ShippingQuote }>();

  useEffect(() => {
    if (size1 + size5 === 0) return;
    const controller = new AbortController();
    getShippingQuote(country, { size1, size5 }, controller.signal)
      .then(({ shipping }) =>
        setResult({
          key,
          quote: shipping
            ? { status: 'ready', shipping }
            : { status: 'undeliverable' },
        }),
      )
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({ key, quote: { status: 'error' } });
        }
      });
    return () => controller.abort();
  }, [key, country, size1, size5]);

  return {
    // An old result is not correct for the new order, so do not show it.
    quote: result?.key === key ? result.quote : { status: 'loading' },
    retry: () => setAttempt((value) => value + 1),
  };
}
