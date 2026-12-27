import { useEffect, useState } from 'react';
import { getShopProducts } from '../api/client';
import type { ShopProduct } from '../api/types';

export type ShopProductsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; products: ShopProduct[] };

export function useShopProducts(): ShopProductsState {
  const [state, setState] = useState<ShopProductsState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    getShopProducts(controller.signal)
      .then(({ products }) => setState({ status: 'ready', products }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      });
    return () => controller.abort();
  }, []);

  return state;
}
