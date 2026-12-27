import { useEffect, useState } from 'react';
import { getShippingCountries } from '../api/client';
import { AUSTRALIA, type ShippingCountry } from '../api/types';

// The buyer can select Australia before the full list loads.
const INITIAL: ShippingCountry[] = [{ code: AUSTRALIA, name: 'Australia' }];

export function useShippingCountries(): {
  countries: ShippingCountry[];
  failed: boolean;
} {
  const [state, setState] = useState({ countries: INITIAL, failed: false });

  useEffect(() => {
    const controller = new AbortController();
    getShippingCountries(controller.signal)
      .then(({ countries }) => setState({ countries, failed: false }))
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ countries: INITIAL, failed: true });
        }
      });
    return () => controller.abort();
  }, []);

  return state;
}
