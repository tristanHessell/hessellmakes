import {
  CHECKOUT_HOLD_MS,
  createCheckout,
  handleShopEvent,
  listShopProducts,
  releaseCheckout,
  type CatalogueProduct,
  type ShopDeps,
  type ShopEvent,
  type ShopGateway,
} from '../lib/shop.ts';
import { createBlobStockStore, type BlobStore } from '../lib/stockStore.ts';

// An in-memory blob store with the same conditional write rules as Netlify Blobs.
function createMemoryBlobStore(): BlobStore {
  const entries = new Map<string, { data: string; etag: string }>();
  let version = 0;
  return {
    async getWithMetadata(key) {
      await Promise.resolve();
      const entry = entries.get(key);
      return entry ? { data: JSON.parse(entry.data), etag: entry.etag } : null;
    },
    async setJSON(key, data, options) {
      await Promise.resolve();
      const current = entries.get(key);
      if (options?.onlyIfNew && current) {
        return { modified: false };
      }
      if (options?.onlyIfMatch && current?.etag !== options.onlyIfMatch) {
        return { modified: false };
      }
      version += 1;
      const etag = `etag-${version}`;
      entries.set(key, { data: JSON.stringify(data), etag });
      return { modified: true, etag };
    },
  };
}

function createFakeGateway(products: CatalogueProduct[]) {
  let sessionCount = 0;
  const sessions = new Map<string, { ballId: string; status: string }>();
  const gateway: ShopGateway = {
    async listProducts() {
      return products.map((product) => ({ ...product }));
    },
    async findProduct(ballId) {
      // Simulate a slow network so concurrent requests overlap.
      await new Promise((resolve) => setTimeout(resolve, 5));
      const product = products.find((item) => item.ballId === ballId);
      return product ? { ...product } : null;
    },
    async recordSale(productId, stock, sessionId) {
      const product = products.find((item) => item.productId === productId)!;
      product.stock = stock;
      product.lastSaleSession = sessionId;
    },
    async createCheckoutSession({ product }) {
      sessionCount += 1;
      const id = `cs_test_${sessionCount}`;
      sessions.set(id, { ballId: product.ballId, status: 'open' });
      return { id, url: `https://checkout.stripe.com/c/pay/${id}` };
    },
    async expireCheckoutSession(sessionId) {
      const session = sessions.get(sessionId);
      if (!session || session.status === 'complete') {
        return null;
      }
      session.status = 'expired';
      return session.ballId;
    },
  };
  return { gateway, products };
}

function product(overrides: Partial<CatalogueProduct> = {}): CatalogueProduct {
  return {
    productId: 'prod_1',
    ballId: 'sk100',
    priceId: 'price_1',
    unitAmount: 25000,
    currency: 'aud',
    stock: 1,
    lastSaleSession: null,
    ...overrides,
  };
}

function setup(products: CatalogueProduct[] = [product()]) {
  let time = 1_000_000;
  const fake = createFakeGateway(products);
  const deps: ShopDeps = {
    gateway: fake.gateway,
    store: createBlobStockStore(createMemoryBlobStore(), {
      now: () => time,
      wait: () => new Promise((resolve) => setTimeout(resolve, 1)),
    }),
    now: () => time,
  };
  return {
    deps,
    products: fake.products,
    advance(ms: number) {
      time += ms;
    },
  };
}

function sessionEvent(
  type: string,
  id: string,
  paymentStatus = 'paid',
  ballId = 'sk100',
): ShopEvent {
  return {
    type,
    data: {
      object: {
        id,
        payment_status: paymentStatus,
        metadata: { ball_id: ballId },
      },
    },
  };
}

const origin = 'https://example.test';

describe('shop stock', () => {
  it('lists in-stock products and hides sold-out products', async () => {
    const { deps } = setup([
      product(),
      product({ productId: 'prod_2', ballId: 'indivisa', stock: 0 }),
    ]);
    await expect(listShopProducts(deps)).resolves.toEqual([
      {
        ballId: 'sk100',
        unitAmount: 25000,
        currency: 'aud',
        status: 'available',
      },
    ]);
  });

  it('reserves the last ball for 1 visitor at a time', async () => {
    const { deps } = setup();
    const first = await createCheckout(deps, 'sk100', origin);
    expect(first).toEqual({
      ok: true,
      url: 'https://checkout.stripe.com/c/pay/cs_test_1',
    });
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toEqual({
      ok: false,
      error: 'reserved',
    });
    expect((await listShopProducts(deps))[0].status).toBe('reserved');
  });

  it('does not oversell when checkouts start at the same time', async () => {
    const { deps } = setup([product({ stock: 2 })]);
    const results = await Promise.all(
      Array.from({ length: 6 }, () => createCheckout(deps, 'sk100', origin)),
    );
    expect(results.filter((result) => result.ok)).toHaveLength(2);
  });

  it('decreases the stock 1 time for a paid session', async () => {
    const { deps, products } = setup([product({ stock: 2 })]);
    await createCheckout(deps, 'sk100', origin);
    const event = sessionEvent('checkout.session.completed', 'cs_test_1');
    await handleShopEvent(deps, event);
    await handleShopEvent(deps, event);
    expect(products[0].stock).toBe(1);
    expect((await listShopProducts(deps))[0].status).toBe('available');
  });

  it('applies concurrent sales without a lost update', async () => {
    const { deps, products } = setup([product({ stock: 3 })]);
    await Promise.all(
      [1, 2, 3].map(() => createCheckout(deps, 'sk100', origin)),
    );
    await Promise.all(
      [1, 2, 3].map((n) =>
        handleShopEvent(
          deps,
          sessionEvent('checkout.session.completed', `cs_test_${n}`),
        ),
      ),
    );
    expect(products[0].stock).toBe(0);
    await expect(listShopProducts(deps)).resolves.toEqual([]);
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toEqual({
      ok: false,
      error: 'sold_out',
    });
  });

  it('ends the reservation when the session expires', async () => {
    const { deps } = setup();
    await createCheckout(deps, 'sk100', origin);
    await handleShopEvent(
      deps,
      sessionEvent('checkout.session.expired', 'cs_test_1'),
    );
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toMatchObject({
      ok: true,
    });
  });

  it('ends the reservation after the hold time', async () => {
    const { deps, advance } = setup();
    await createCheckout(deps, 'sk100', origin);
    advance(CHECKOUT_HOLD_MS + 1);
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toMatchObject({
      ok: true,
    });
  });

  it('ends the reservation when the visitor leaves the checkout', async () => {
    const { deps } = setup();
    await createCheckout(deps, 'sk100', origin);
    await releaseCheckout(deps, 'cs_test_1');
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toMatchObject({
      ok: true,
    });
  });

  it('keeps the reservation while a delayed payment is pending', async () => {
    const { deps, products, advance } = setup();
    await createCheckout(deps, 'sk100', origin);
    await handleShopEvent(
      deps,
      sessionEvent('checkout.session.completed', 'cs_test_1', 'unpaid'),
    );
    advance(CHECKOUT_HOLD_MS + 1);
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toEqual({
      ok: false,
      error: 'reserved',
    });
    await handleShopEvent(
      deps,
      sessionEvent('checkout.session.async_payment_succeeded', 'cs_test_1'),
    );
    expect(products[0].stock).toBe(0);
  });

  it('releases the reservation when a delayed payment fails', async () => {
    const { deps } = setup();
    await createCheckout(deps, 'sk100', origin);
    await handleShopEvent(
      deps,
      sessionEvent('checkout.session.completed', 'cs_test_1', 'unpaid'),
    );
    await handleShopEvent(
      deps,
      sessionEvent('checkout.session.async_payment_failed', 'cs_test_1'),
    );
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toMatchObject({
      ok: true,
    });
  });

  it('ignores events with no ball ID', async () => {
    const { deps, products } = setup();
    await handleShopEvent(deps, {
      type: 'checkout.session.completed',
      data: {
        object: { id: 'cs_other', payment_status: 'paid', metadata: {} },
      },
    });
    expect(products[0].stock).toBe(1);
  });

  it('unlocks the record when an update fails', async () => {
    const { deps } = setup();
    await expect(
      deps.store.update('sk100', async () => {
        throw new Error('Stripe is down');
      }),
    ).rejects.toThrow('Stripe is down');
    await expect(createCheckout(deps, 'sk100', origin)).resolves.toMatchObject({
      ok: true,
    });
  });
});
