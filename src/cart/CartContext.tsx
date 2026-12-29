import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  MAX_CUSTOMISATION_LENGTH,
  MAX_ORDER_QUANTITY,
  isSameLine,
  type CheckoutItem,
} from '../api/types';

const STORAGE_KEY = 'hessellmakes-cart';

interface CartContextValue {
  // The cart holds only IDs, quantities, and customisation text.
  // Thus the pages always show the current Square price.
  items: CheckoutItem[];
  // The number of balls in the cart.
  count: number;
  isFull: boolean;
  // Set the quantity of a line. A quantity of 0 removes it.
  setQuantity: (
    variationId: string,
    quantity: number,
    customisation?: string,
  ) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function countBalls(items: CheckoutItem[]): number {
  return items.reduce((total, { quantity }) => total + quantity, 0);
}

function isCartItem(value: unknown): value is CheckoutItem {
  if (typeof value !== 'object' || value === null) return false;
  const { variationId, quantity, customisation } = value as Record<
    string,
    unknown
  >;
  return (
    typeof variationId === 'string' &&
    Number.isInteger(quantity) &&
    Number(quantity) > 0 &&
    (customisation === undefined ||
      (typeof customisation === 'string' &&
        customisation.trim() !== '' &&
        customisation.length <= MAX_CUSTOMISATION_LENGTH))
  );
}

// A browser can block the storage, and a visitor can edit the stored value.
function readStoredCart(): CheckoutItem[] {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? '[]',
    );
    if (!Array.isArray(stored) || !stored.every(isCartItem)) return [];
    const isValid =
      stored.every(
        (item, index) =>
          stored.findIndex((other) => isSameLine(other, item)) === index,
      ) && countBalls(stored) <= MAX_ORDER_QUANTITY;
    return isValid ? stored : [];
  } catch {
    return [];
  }
}

function storeCart(items: CheckoutItem[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // The cart then lasts only until the page closes.
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState(readStoredCart);

  // Follow the changes that the visitor makes in another tab.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        setItems(readStoredCart());
      }
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const update = useCallback((next: CheckoutItem[]) => {
    storeCart(next);
    setItems(next);
  }, []);
  const clearCart = useCallback(() => update([]), [update]);

  const value = useMemo<CartContextValue>(() => {
    const count = countBalls(items);
    return {
      items,
      count,
      isFull: count >= MAX_ORDER_QUANTITY,
      setQuantity: (variationId, quantity, customisation) => {
        // JSON leaves out the customisation when it is undefined.
        const line = { variationId, quantity, customisation };
        const exists = items.some((item) => isSameLine(item, line));
        const next = exists
          ? items.map((item) => (isSameLine(item, line) ? line : item))
          : [...items, line];
        if (countBalls(next) > MAX_ORDER_QUANTITY) return;
        update(next.filter((item) => item.quantity > 0));
      },
      clearCart,
    };
  }, [items, update, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
