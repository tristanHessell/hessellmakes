import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, createCheckout } from '../api/client';
import { totalShipping } from '../api/shipping';
import {
  shippingRegions,
  type CheckoutUnavailableResponse,
  type ShippingRegion,
} from '../api/types';
import { useCart } from '../cart/CartContext';
import { useSeo } from '../hooks/useSeo';
import { useShopProducts } from '../hooks/useShopProducts';
import { siteRoutes } from '../siteRoutes';
import { formatMoney } from '../utils/formatMoney';
import styles from './Cart.module.css';

const REGION_LABELS: Record<ShippingRegion, string> = {
  australia: 'Australia',
  international: 'International',
};

function readUnavailableIds(error: unknown): string[] {
  if (!(error instanceof ApiError) || error.status !== 409) return [];
  const body = error.body as Partial<CheckoutUnavailableResponse> | null;
  return body?.unavailableIds ?? [];
}

export function Cart() {
  const { variationIds, removeItem } = useCart();
  const shop = useShopProducts();
  const [region, setRegion] = useState<ShippingRegion>('australia');
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [checkoutFailed, setCheckoutFailed] = useState(false);
  const [unavailableIds, setUnavailableIds] = useState<string[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useSeo({
    noindex: !siteRoutes.cart.indexable,
    title: 'Cart',
    description: 'Review the soccer balls in your HessellMakes cart.',
  });

  // The browser can restore this page when the buyer goes back from Square.
  // Enable the checkout button again in that case.
  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) setCheckoutPending(false);
    }

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  const products = shop.status === 'ready' ? shop.products : [];
  const lines = variationIds.map((id) => {
    const product = products.find(({ variations }) =>
      variations.some((variation) => variation.id === id),
    );
    const variation = product?.variations.find((item) => item.id === id);
    const price = variation?.price;
    const shipping = variation?.shipping;
    const canBuy =
      variation?.available && price && shipping && !unavailableIds.includes(id);
    return {
      id,
      name: product?.name ?? 'Ball',
      option:
        product && product.variations.length > 1 ? variation?.name : undefined,
      imageUrl: product?.imageUrl,
      sale: canBuy ? { price, shipping } : null,
    };
  });
  const sales = lines.flatMap(({ sale }) => (sale ? [sale] : []));
  const canCheckout = lines.length > 0 && sales.length === lines.length;
  const subtotal = sales.reduce((total, { price }) => total + price.amount, 0);
  const shippingTotal = totalShipping(
    sales.map(({ shipping }) => shipping[region]),
  );
  const { currency } = shippingTotal;

  function remove(id: string) {
    removeItem(id);
    setCheckoutFailed(false);
    // The button goes away, so move the focus to a stable element.
    headingRef.current?.focus();
  }

  async function checkout() {
    setCheckoutPending(true);
    setCheckoutFailed(false);
    try {
      const { checkoutUrl } = await createCheckout({
        items: variationIds.map((variationId) => ({
          variationId,
          quantity: 1,
        })),
        region,
      });
      window.location.assign(checkoutUrl);
    } catch (error) {
      const ids = readUnavailableIds(error);
      setUnavailableIds(ids);
      setCheckoutFailed(ids.length === 0);
      setCheckoutPending(false);
    }
  }

  return (
    <div className={styles.page}>
      <h1 ref={headingRef} tabIndex={-1}>
        Your cart
      </h1>

      {lines.length === 0 && <p>Your cart is empty.</p>}

      {lines.length > 0 && shop.status === 'loading' && (
        <p role="status">Loading your cart…</p>
      )}

      {lines.length > 0 && shop.status === 'error' && (
        <p role="alert">
          Your cart could not load right now. Please try again soon.
        </p>
      )}

      {lines.length > 0 && shop.status === 'ready' && (
        <>
          <ul className={styles.lines}>
            {lines.map(({ id, name, option, imageUrl, sale }) => (
              <li key={id} className={styles.line}>
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt=""
                    width="80"
                    height="80"
                    className={styles.image}
                  />
                )}
                <div className={styles.details}>
                  <h2>{name}</h2>
                  {option && <p>{option}</p>}
                  <p>
                    {sale ? formatMoney(sale.price) : 'No longer available'}
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.removeButton}
                  aria-label={`Remove ${name}`}
                  disabled={checkoutPending}
                  onClick={() => remove(id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>

          {!canCheckout && (
            <p role="alert" className={styles.notice}>
              Some of your balls are no longer available. Remove them to
              continue to checkout.
            </p>
          )}

          <label className={styles.region}>
            Deliver to
            <select
              value={region}
              disabled={checkoutPending}
              onChange={(event) =>
                setRegion(event.target.value as ShippingRegion)
              }
            >
              {shippingRegions.map((value) => (
                <option key={value} value={value}>
                  {REGION_LABELS[value]}
                </option>
              ))}
            </select>
          </label>

          {canCheckout && (
            <dl className={styles.totals}>
              <div>
                <dt>Subtotal</dt>
                <dd>{formatMoney({ amount: subtotal, currency })}</dd>
              </div>
              <div>
                <dt>Shipping</dt>
                <dd>{formatMoney(shippingTotal)}</dd>
              </div>
              <div className={styles.total}>
                <dt>Total</dt>
                <dd>
                  {formatMoney({
                    amount: subtotal + shippingTotal.amount,
                    currency,
                  })}
                </dd>
              </div>
            </dl>
          )}

          <button
            type="button"
            className={styles.checkoutButton}
            disabled={!canCheckout || checkoutPending}
            onClick={checkout}
          >
            {checkoutPending ? 'Opening checkout…' : 'Checkout'}
          </button>
          {checkoutFailed && (
            <p role="alert" className={styles.notice}>
              The checkout could not open. Please try again, or contact us
              through the Order page.
            </p>
          )}
          <p className={styles.note}>
            You will pay on a secure Square checkout page.
          </p>
        </>
      )}

      <Link to={`../${siteRoutes.shop2.path}`}>Continue shopping</Link>
    </div>
  );
}
