import type {
  CheckoutUnavailableResponse,
  ShopProduct,
} from '../../src/api/types.ts';
import {
  activeHolds,
  MAX_APPLIED_SESSIONS,
  type StockStore,
} from './stockStore.ts';

// The shop logic does not import Stripe or Netlify Blobs.
// The functions give it a gateway and a store, so the tests can use fakes.

export interface CatalogueProduct {
  productId: string;
  ballId: string;
  priceId: string;
  unitAmount: number;
  currency: string;
  /** The quantity on hand, from the `stock` metadata of the Stripe product. */
  stock: number;
  /** The Checkout Session of the latest sale that changed the stock. */
  lastSaleSession: string | null;
}

export interface CreatedSession {
  id: string;
  url: string;
}

export interface ShopGateway {
  listProducts(): Promise<CatalogueProduct[]>;
  findProduct(ballId: string): Promise<CatalogueProduct | null>;
  recordSale(
    productId: string,
    stock: number,
    sessionId: string,
  ): Promise<void>;
  createCheckoutSession(options: {
    product: CatalogueProduct;
    origin: string;
    expiresAt: number;
  }): Promise<CreatedSession>;
  /** Expire an open session. Return the ball ID of the session, if any. */
  expireCheckoutSession(sessionId: string): Promise<string | null>;
}

export interface ShopDeps {
  gateway: ShopGateway;
  store: StockStore;
  now?: () => number;
}

// Stripe requires an expiry time at least 30 minutes after creation.
export const CHECKOUT_HOLD_MS = 31 * 60 * 1000;

export async function listShopProducts({
  gateway,
  store,
  now = Date.now,
}: ShopDeps): Promise<ShopProduct[]> {
  const products = await gateway.listProducts();
  const listed = await Promise.all(
    products
      .filter((product) => product.stock > 0)
      .map(async (product): Promise<ShopProduct> => {
        const state = await store.read(product.ballId);
        const held = Object.keys(activeHolds(state, now())).length;
        return {
          ballId: product.ballId,
          unitAmount: product.unitAmount,
          currency: product.currency,
          status: held >= product.stock ? 'reserved' : 'available',
        };
      }),
  );
  return listed;
}

export type CheckoutResult =
  | { ok: true; url: string }
  | { ok: false; error: CheckoutUnavailableResponse['error'] };

// Reserve 1 unit for the visitor and create a Checkout Session.
// The reservation ends when the session completes or expires.
export async function createCheckout(
  { gateway, store, now = Date.now }: ShopDeps,
  ballId: string,
  origin: string,
): Promise<CheckoutResult> {
  return store.update<CheckoutResult>(ballId, async (state) => {
    const holds = activeHolds(state, now());
    const product = await gateway.findProduct(ballId);

    if (!product || product.stock <= 0) {
      return {
        state: { ...state, holds },
        result: { ok: false, error: 'sold_out' },
      };
    }
    if (Object.keys(holds).length >= product.stock) {
      return {
        state: { ...state, holds },
        result: { ok: false, error: 'reserved' },
      };
    }

    const expiresAt = now() + CHECKOUT_HOLD_MS;
    const session = await gateway.createCheckoutSession({
      product,
      origin,
      expiresAt,
    });
    return {
      state: { ...state, holds: { ...holds, [session.id]: expiresAt } },
      result: { ok: true, url: session.url },
    };
  });
}

// Decrease the stock by 1 for a paid session.
// Stripe can send the same event more than 1 time.
// The applied list and the last sale on the product make the change happen 1 time.
export async function applySale(
  { gateway, store }: ShopDeps,
  ballId: string,
  sessionId: string,
): Promise<void> {
  await store.update(ballId, async (state) => {
    const { [sessionId]: _removed, ...holds } = state.holds;
    void _removed;

    if (state.applied.includes(sessionId)) {
      return { state: { ...state, holds }, result: undefined };
    }

    const product = await gateway.findProduct(ballId);
    if (product && product.lastSaleSession !== sessionId) {
      await gateway.recordSale(
        product.productId,
        Math.max(product.stock - 1, 0),
        sessionId,
      );
    }

    const applied = [...state.applied, sessionId].slice(-MAX_APPLIED_SESSIONS);
    return { state: { holds, applied }, result: undefined };
  });
}

// A delayed payment method, for example a bank debit, completes the session before the money arrives.
// Keep the reservation until Stripe reports the result of the payment.
export const DELAYED_PAYMENT_HOLD_MS = 14 * 24 * 60 * 60 * 1000;

export async function extendHold(
  { store, now = Date.now }: ShopDeps,
  ballId: string,
  sessionId: string,
): Promise<void> {
  await store.update(ballId, async (state) => {
    if (state.applied.includes(sessionId)) {
      return { state, result: undefined };
    }
    const holds = {
      ...state.holds,
      [sessionId]: now() + DELAYED_PAYMENT_HOLD_MS,
    };
    return { state: { ...state, holds }, result: undefined };
  });
}

// End the reservation of a session that expired or that the visitor left.
export async function releaseHold(
  { store }: ShopDeps,
  ballId: string,
  sessionId: string,
): Promise<void> {
  await store.update(ballId, async (state) => {
    const { [sessionId]: _removed, ...holds } = state.holds;
    void _removed;
    return { state: { ...state, holds }, result: undefined };
  });
}

export async function releaseCheckout(
  deps: ShopDeps,
  sessionId: string,
): Promise<void> {
  const ballId = await deps.gateway.expireCheckoutSession(sessionId);
  if (ballId) {
    await releaseHold(deps, ballId, sessionId);
  }
}

// The part of a Stripe event that the webhook uses.
export interface ShopEvent {
  type: string;
  data: {
    object: {
      id: string;
      payment_status?: string;
      metadata?: Record<string, string> | null;
    };
  };
}

export async function handleShopEvent(
  deps: ShopDeps,
  event: ShopEvent,
): Promise<void> {
  const session = event.data.object;
  const ballId = session.metadata?.ball_id;
  if (!ballId) {
    return;
  }

  switch (event.type) {
    case 'checkout.session.completed':
      if (session.payment_status === 'unpaid') {
        await extendHold(deps, ballId, session.id);
      } else {
        await applySale(deps, ballId, session.id);
      }
      break;
    case 'checkout.session.async_payment_succeeded':
      await applySale(deps, ballId, session.id);
      break;
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed':
      await releaseHold(deps, ballId, session.id);
      break;
  }
}
