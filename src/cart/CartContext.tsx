import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MAX_ORDER_QUANTITY } from '../api/types';

const STORAGE_KEY = 'hessellmakes-cart';

interface CartContextValue {
  // The cart holds one of each variation, because each ball is one of a kind.
  // It holds only IDs, so the pages always show the current Square price.
  variationIds: string[];
  isFull: boolean;
  addItem: (variationId: string) => void;
  removeItem: (variationId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

// A browser can block the storage, and a visitor can edit the stored value.
function readStoredCart(): string[] {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? '[]',
    );
    if (!Array.isArray(stored)) return [];
    const ids = stored.filter((id): id is string => typeof id === 'string');
    return [...new Set(ids)].slice(0, MAX_ORDER_QUANTITY);
  } catch {
    return [];
  }
}

function storeCart(variationIds: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(variationIds));
  } catch {
    // The cart then lasts only until the page closes.
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [variationIds, setVariationIds] = useState(readStoredCart);

  // Follow the changes that the visitor makes in another tab.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        setVariationIds(readStoredCart());
      }
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const update = useCallback((next: string[]) => {
    storeCart(next);
    setVariationIds(next);
  }, []);
  const clearCart = useCallback(() => update([]), [update]);

  const value = useMemo<CartContextValue>(() => {
    const isFull = variationIds.length >= MAX_ORDER_QUANTITY;
    return {
      variationIds,
      isFull,
      addItem: (variationId) => {
        if (isFull || variationIds.includes(variationId)) return;
        update([...variationIds, variationId]);
      },
      removeItem: (variationId) =>
        update(variationIds.filter((id) => id !== variationId)),
      clearCart,
    };
  }, [variationIds, update, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
