import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, createCheckout } from '../api/client';
import {
  AUSTRALIA,
  MAX_ORDER_QUANTITY,
  NO_BALLS,
  type BallCounts,
  type CheckoutItem,
  type CheckoutUnavailableResponse,
} from '../api/types';
import { useCart } from '../cart/CartContext';
import { BallImage } from '../components/BallImage';
import { useSeo } from '../hooks/useSeo';
import { useShippingCountries } from '../hooks/useShippingCountries';
import { useShippingQuote } from '../hooks/useShippingQuote';
import { useShopProducts } from '../hooks/useShopProducts';
import { siteRoutes } from '../siteRoutes';
import { formatMoney } from '../utils/formatMoney';
import { usDuty } from '../utils/usDuty';
import styles from './Cart.module.css';

function readUnavailable(error: unknown): CheckoutItem[] {
  if (!(error instanceof ApiError) || error.status !== 409) return [];
  const body = error.body as Partial<CheckoutUnavailableResponse> | null;
  return body?.unavailable ?? [];
}

export function Cart() {
  const { items, count, setQuantity } = useCart();
  const shop = useShopProducts();
  const { countries, failed: countriesFailed } = useShippingCountries();
  const [country, setCountry] = useState(AUSTRALIA);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [checkoutFailed, setCheckoutFailed] = useState(false);
  // The checkout function can know a newer stock count than the product list.
  const [unavailable, setUnavailable] = useState<CheckoutItem[]>([]);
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
  const lines = items.map((item) => {
    const { variationId: id, quantity, customisation } = item;
    const product = products.find(({ variations }) =>
      variations.some((variation) => variation.id === id),
    );
    const variation = product?.variations.find((option) => option.id === id);
    const price = variation?.price;
    const ballSize = variation?.ballSize ?? null;
    const digital = variation?.digital ?? false;
    const stock = variation?.available
      ? (unavailable.find(({ variationId }) => variationId === id)?.quantity ??
        variation.stock ??
        MAX_ORDER_QUANTITY)
      : 0;
    // Custom balls can put a variation on more than one line.
    const onOtherLines = items
      .filter((other) => other.variationId === id && other !== item)
      .reduce((total, other) => total + other.quantity, 0);
    return {
      id,
      quantity,
      customisation,
      name: product?.name ?? 'Ball',
      option:
        product && product.variations.length > 1 ? variation?.name : undefined,
      imageUrl: product?.imageUrl,
      digital,
      sale:
        price && (ballSize || digital) && stock > 0
          ? { price, ballSize, stock, limit: stock - onOtherLines }
          : null,
    };
  });
  const canCheckout =
    lines.length > 0 &&
    lines.every(({ sale, quantity }) => sale && quantity <= sale.limit);
  // A digital item has no shipping and no duty.
  const needsShipping = lines.some(({ digital }) => !digital);
  let subtotal = 0;
  let dutiable = 0;
  const balls: BallCounts = { ...NO_BALLS };
  for (const { sale, quantity, digital } of lines) {
    if (!sale || !canCheckout) continue;
    subtotal += sale.price.amount * quantity;
    if (!sale.ballSize || digital) continue;
    dutiable += sale.price.amount * quantity;
    balls[sale.ballSize] += quantity;
  }
  const { quote, retry } = useShippingQuote(country, balls);
  const currency = 'AUD';
  const duty = needsShipping
    ? usDuty(country, { amount: dutiable, currency })
    : null;
  const readyShipping = quote.status === 'ready' ? quote.shipping.amount : null;
  // The value is null until the shipping price is known.
  const shipping = needsShipping ? readyShipping : 0;

  // List the quantities that the stock and the cart limit permit.
  // Include the current quantity, because the stock can drop below it.
  function quantityOptions(quantity: number, limit: number): number[] {
    const most = Math.min(limit, quantity + MAX_ORDER_QUANTITY - count);
    return Array.from(
      { length: Math.max(most, quantity) },
      (_, index) => index + 1,
    );
  }

  function remove(id: string, customisation?: string) {
    setQuantity(id, 0, customisation);
    setCheckoutFailed(false);
    // The button goes away, so move the focus to a stable element.
    headingRef.current?.focus();
  }

  async function checkout() {
    setCheckoutPending(true);
    setCheckoutFailed(false);
    try {
      const { checkoutUrl } = await createCheckout({
        items,
        country,
      });
      window.location.assign(checkoutUrl);
    } catch (error) {
      const found = readUnavailable(error);
      setUnavailable(found);
      setCheckoutFailed(found.length === 0);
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
            {lines.map(
              ({
                id,
                quantity,
                customisation,
                name,
                option,
                imageUrl,
                sale,
              }) => (
                <li
                  key={`${id} ${customisation ?? ''}`}
                  className={styles.line}
                >
                  <BallImage
                    imageUrl={imageUrl}
                    alt=""
                    size={80}
                    className={styles.image}
                  />
                  <div className={styles.details}>
                    <h2>{name}</h2>
                    {option && <p>{option}</p>}
                    {customisation && (
                      <p className={styles.customisation}>{customisation}</p>
                    )}
                    <p>
                      {sale
                        ? `${formatMoney(sale.price)}${quantity > 1 ? ' each' : ''}`
                        : 'No longer available'}
                    </p>
                    {sale && quantity > sale.limit && (
                      <p>Only {sale.stock} left in stock</p>
                    )}
                  </div>
                  {sale && (
                    <label className={styles.quantity}>
                      Quantity
                      <select
                        aria-label={`Quantity of ${name}`}
                        value={quantity}
                        disabled={checkoutPending}
                        onChange={(event) =>
                          setQuantity(
                            id,
                            Number(event.target.value),
                            customisation,
                          )
                        }
                      >
                        {quantityOptions(quantity, sale.limit).map((value) => (
                          <option
                            key={value}
                            value={value}
                            disabled={value > sale.limit}
                          >
                            {value}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    type="button"
                    className={styles.removeButton}
                    aria-label={`Remove ${name}`}
                    disabled={checkoutPending}
                    onClick={() => remove(id, customisation)}
                  >
                    Remove
                  </button>
                </li>
              ),
            )}
          </ul>

          {!canCheckout && (
            <p role="alert" className={styles.notice}>
              Some of your balls are no longer available. Change the quantity or
              remove them to continue to checkout.
            </p>
          )}

          {needsShipping && (
            <label className={styles.country}>
              Deliver to
              <select
                value={country}
                disabled={checkoutPending}
                onChange={(event) => {
                  setCountry(event.target.value);
                  setCheckoutFailed(false);
                }}
              >
                {countries.map(({ code, name }) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {needsShipping && countriesFailed && (
            <p role="alert" className={styles.notice}>
              The other countries could not load. Reload the page to deliver
              outside Australia.
            </p>
          )}

          {canCheckout && (
            <dl className={styles.totals}>
              <div>
                <dt>Subtotal</dt>
                <dd>{formatMoney({ amount: subtotal, currency })}</dd>
              </div>
              {needsShipping && (
                <div>
                  <dt>Shipping</dt>
                  <dd aria-live="polite">
                    {quote.status === 'ready' && formatMoney(quote.shipping)}
                    {quote.status === 'loading' && 'Calculating…'}
                    {(quote.status === 'error' ||
                      quote.status === 'undeliverable') &&
                      'Not available'}
                  </dd>
                </div>
              )}
              {duty && (
                <div>
                  <dt>US duty</dt>
                  <dd>{formatMoney(duty)}</dd>
                </div>
              )}
              {shipping !== null && (
                <div className={styles.total}>
                  <dt>Total</dt>
                  <dd>
                    {formatMoney({
                      amount: subtotal + shipping + (duty?.amount ?? 0),
                      currency,
                    })}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {canCheckout && duty && (
            <p className={styles.note}>
              US duty covers the import duty on your balls and the fee to
              process it. We pay it for you when we post your order.
            </p>
          )}

          {canCheckout && needsShipping && quote.status === 'undeliverable' && (
            <p role="alert" className={styles.notice}>
              Australia Post does not deliver to this country right now. Please
              contact us through the Order page.
            </p>
          )}

          {canCheckout && needsShipping && quote.status === 'error' && (
            <div role="alert" className={styles.notice}>
              <p>The shipping price could not load.</p>
              <button
                type="button"
                className={styles.retryButton}
                onClick={retry}
              >
                Try again
              </button>
            </div>
          )}

          <button
            type="button"
            className={styles.checkoutButton}
            disabled={!canCheckout || shipping === null || checkoutPending}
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
            You will pay on a secure Square checkout page. Read about{' '}
            <Link to={`../${siteRoutes.shippingReturns.path}`}>
              shipping and returns
            </Link>
            .
          </p>
        </>
      )}

      <Link to={`../${siteRoutes.shop.path}`}>Continue shopping</Link>
    </div>
  );
}
