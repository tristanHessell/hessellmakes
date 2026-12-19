import Stripe from 'stripe';
import type { CatalogueProduct, ShopGateway } from './shop.ts';

// Stripe product metadata keys.
// Set `ball_id` and `stock` on each product in the Stripe Dashboard.
const BALL_ID_KEY = 'ball_id';
const STOCK_KEY = 'stock';
const LAST_SALE_KEY = 'last_sale_session';

export function readEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`The environment variable ${name} is not set.`);
  }
  return value;
}

export function createStripe(): Stripe {
  return new Stripe(readEnv('STRIPE_SECRET_KEY'));
}

function toCatalogueProduct(product: Stripe.Product): CatalogueProduct | null {
  const ballId = product.metadata[BALL_ID_KEY];
  const price = product.default_price;
  if (!ballId || !price || typeof price === 'string') {
    return null;
  }
  if (price.unit_amount === null || price.type !== 'one_time') {
    return null;
  }

  // A product with no stock value is a one-off ball.
  const rawStock = product.metadata[STOCK_KEY];
  const stock = rawStock === undefined ? 1 : Number.parseInt(rawStock, 10);

  return {
    productId: product.id,
    ballId,
    priceId: price.id,
    unitAmount: price.unit_amount,
    currency: price.currency,
    stock: Number.isFinite(stock) ? stock : 0,
    lastSaleSession: product.metadata[LAST_SALE_KEY] || null,
  };
}

// The comma-separated list of countries for the shipping address.
function allowedCountries(): Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[] {
  const value = process.env.SHOP_SHIPPING_COUNTRIES ?? 'AU';
  return value
    .split(',')
    .map((code) => code.trim().toUpperCase())
    .filter(
      Boolean,
    ) as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[];
}

// The comma-separated list of Stripe shipping rate IDs.
function shippingOptions(): Stripe.Checkout.SessionCreateParams.ShippingOption[] {
  const value = process.env.SHOP_SHIPPING_RATE_IDS ?? '';
  return value
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .map((id) => ({ shipping_rate: id }));
}

export function createStripeGateway(stripe: Stripe): ShopGateway {
  async function listProducts(): Promise<CatalogueProduct[]> {
    const products: CatalogueProduct[] = [];
    for await (const product of stripe.products.list({
      active: true,
      limit: 100,
      expand: ['data.default_price'],
    })) {
      const item = toCatalogueProduct(product);
      if (item) {
        products.push(item);
      }
    }
    return products;
  }

  return {
    listProducts,

    async findProduct(ballId) {
      const products = await listProducts();
      return products.find((product) => product.ballId === ballId) ?? null;
    },

    async recordSale(productId, stock, sessionId) {
      // 1 request changes both values, so they cannot disagree.
      await stripe.products.update(productId, {
        metadata: { [STOCK_KEY]: String(stock), [LAST_SALE_KEY]: sessionId },
      });
    },

    async createCheckoutSession({ product, origin, expiresAt }) {
      const metadata = { [BALL_ID_KEY]: product.ballId };
      const shipping = shippingOptions();
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: [{ price: product.priceId, quantity: 1 }],
        metadata,
        payment_intent_data: { metadata },
        expires_at: Math.floor(expiresAt / 1000),
        shipping_address_collection: { allowed_countries: allowedCountries() },
        ...(shipping.length > 0 ? { shipping_options: shipping } : {}),
        success_url: `${origin}/shop?checkout=success`,
        cancel_url: `${origin}/shop?checkout=cancelled&session_id={CHECKOUT_SESSION_ID}`,
      });
      if (!session.url) {
        throw new Error('Stripe returned a Checkout Session with no URL.');
      }
      return { id: session.id, url: session.url };
    },

    async expireCheckoutSession(sessionId) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.status === 'open') {
        await stripe.checkout.sessions.expire(sessionId);
      }
      return session.status === 'complete'
        ? null
        : (session.metadata?.[BALL_ID_KEY] ?? null);
    },
  };
}
