import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createCheckout, getShopProducts } from '../api/client';
import {
  shippingRegions,
  type Money,
  type ShippingRegion,
  type ShopProduct,
  type ShopVariation,
} from '../api/types';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import { ExternalLink } from '../components/ExternalLink';
import styles from './Shop2.module.css';

const ETSY_URL = 'https://www.etsy.com/au/shop/Hessellmakes';

const REGION_LABELS: Record<ShippingRegion, string> = {
  australia: 'Australia',
  international: 'International',
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; products: ShopProduct[] };

function formatMoney(money: Money): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: money.currency,
  }).format(money.amount / 100);
}

function priceLabel(product: ShopProduct): string {
  const prices = product.variations
    .map((variation) => variation.price)
    .filter((price): price is Money => price !== null);
  if (prices.length === 0) return 'Price on request';
  const lowest = prices.reduce((a, b) => (b.amount < a.amount ? b : a));
  const hasRange = prices.some((price) => price.amount !== lowest.amount);
  return `${hasRange ? 'From ' : ''}${formatMoney(lowest)}`;
}

function isSoldOut(product: ShopProduct): boolean {
  return product.variations.every((variation) => !variation.available);
}

function checkoutCompleted(): boolean {
  return (
    new URLSearchParams(window.location.search).get('checkout') === 'complete'
  );
}

export function Shop2() {
  const [loadState, setLoadState] = useState<LoadState>({
    status: 'loading',
  });
  const [selected, setSelected] = useState<ShopProduct | null>(null);
  const [variationId, setVariationId] = useState('');
  const [region, setRegion] = useState<ShippingRegion>('australia');
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [checkoutFailed, setCheckoutFailed] = useState(false);
  const [completed] = useState(checkoutCompleted);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useSeo({
    noindex: !siteRoutes.shop2.indexable,
    title: 'Shop',
    description:
      'Buy pre-made leather soccer balls from HessellMakes, hand-stitched in Perth, Western Australia.',
  });

  useEffect(() => {
    const controller = new AbortController();
    getShopProducts(controller.signal)
      .then(({ products }) => setLoadState({ status: 'ready', products }))
      .catch(() => {
        if (!controller.signal.aborted) setLoadState({ status: 'error' });
      });
    return () => controller.abort();
  }, []);

  function openProduct(product: ShopProduct) {
    setSelected(product);
    const firstAvailable =
      product.variations.find((variation) => variation.available) ??
      product.variations[0];
    setVariationId(firstAvailable.id);
    setCheckoutFailed(false);
    dialogRef.current?.showModal();
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) {
      dialogRef.current?.close();
    }
  }

  async function buy(variation: ShopVariation) {
    setCheckoutPending(true);
    setCheckoutFailed(false);
    try {
      const { checkoutUrl } = await createCheckout({
        variationId: variation.id,
        quantity: 1,
        region,
      });
      window.location.assign(checkoutUrl);
    } catch {
      setCheckoutFailed(true);
      setCheckoutPending(false);
    }
  }

  const selectedVariation = selected?.variations.find(
    (variation) => variation.id === variationId,
  );

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1>Shop</h1>
        <p className={styles.lead}>
          Made by hand. Chosen by you. Explore our pre-made leather soccer
          balls, each with its own colours, character and story.
        </p>
      </header>

      {completed && (
        <p role="status" className={styles.notice}>
          <strong>Thank you for your order.</strong> Square will email your
          receipt. We will be in touch when your ball ships.
        </p>
      )}

      <section aria-labelledby="collection-heading">
        <div className={styles.sectionHeading}>
          <h2 id="collection-heading">The pre-made collection</h2>
          <p>
            Each ball is one of a kind. Secure checkout is provided by Square.
          </p>
        </div>

        {loadState.status === 'loading' && (
          <p role="status">Loading the collection…</p>
        )}

        {loadState.status === 'error' && (
          <div className={styles.availability}>
            <strong>The online shop is not available right now.</strong>
            <span>Shop current stock on Etsy.</span>
            <ExternalLink href={ETSY_URL} label="Visit Etsy" />
          </div>
        )}

        {loadState.status === 'ready' && loadState.products.length === 0 && (
          <div className={styles.availability}>
            <strong>There are no balls in stock right now.</strong>
            <span>Check back soon, or shop on Etsy.</span>
            <ExternalLink href={ETSY_URL} label="Visit Etsy" />
          </div>
        )}

        {loadState.status === 'ready' && loadState.products.length > 0 && (
          <ul className={styles.grid}>
            {loadState.products.map((product) => (
              <li key={product.id} className={styles.product}>
                {product.imageUrl && (
                  <img
                    src={product.imageUrl}
                    alt={product.name}
                    width="480"
                    height="480"
                    loading="lazy"
                    className={styles.productImage}
                  />
                )}
                <div className={styles.productInfo}>
                  <p className={styles.eyebrow}>Hand-stitched leather</p>
                  <h3>{product.name}</h3>
                  <p className={styles.description}>{product.description}</p>
                  <p className={styles.priceNote}>
                    {isSoldOut(product) ? 'Sold out' : priceLabel(product)}
                  </p>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => openProduct(product)}
                  >
                    View {product.name}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="shop-ball-title"
        onClose={() => setSelected(null)}
        onClick={handleBackdropClick}
      >
        {selected && (
          <div className={styles.dialogContent}>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
            >
              &times;
            </button>
            {selected.imageUrl && (
              <img
                src={selected.imageUrl}
                alt={selected.name}
                width="480"
                height="480"
                className={styles.productImage}
              />
            )}
            <div>
              <p className={styles.eyebrow}>Hand-stitched leather</p>
              <h2 id="shop-ball-title">{selected.name}</h2>
              <p className={styles.description}>{selected.description}</p>
              {selected.variations.length > 1 && (
                <label className={styles.optionLabel}>
                  Option
                  <select
                    className={styles.select}
                    value={variationId}
                    onChange={(event) => setVariationId(event.target.value)}
                  >
                    {selected.variations.map((variation) => (
                      <option
                        key={variation.id}
                        value={variation.id}
                        disabled={!variation.available}
                      >
                        {variation.name}
                        {variation.available ? '' : ' (sold out)'}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p className={styles.priceNote}>
                {selectedVariation?.price
                  ? formatMoney(selectedVariation.price)
                  : 'Price on request'}
              </p>
              {selectedVariation?.available && selectedVariation.shipping && (
                <>
                  <label className={styles.optionLabel}>
                    Deliver to
                    <select
                      className={styles.select}
                      value={region}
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
                  <p role="status" className={styles.priceNote}>
                    Shipping: {formatMoney(selectedVariation.shipping[region])}
                  </p>
                </>
              )}
              {selectedVariation?.available && !selectedVariation.shipping && (
                <p className={styles.checkoutNotice}>
                  This ball is not available to buy online yet. Please contact
                  us through the Order page.
                </p>
              )}
              <button
                type="button"
                className={styles.purchaseButton}
                disabled={
                  !selectedVariation?.available ||
                  !selectedVariation.price ||
                  !selectedVariation.shipping ||
                  checkoutPending
                }
                onClick={() => selectedVariation && buy(selectedVariation)}
              >
                {selectedVariation?.available
                  ? checkoutPending
                    ? 'Opening checkout…'
                    : 'Buy now'
                  : 'Sold out'}
              </button>
              {checkoutFailed && (
                <p role="alert" className={styles.checkoutNotice}>
                  The checkout could not open. Please try again, or contact us
                  through the Order page.
                </p>
              )}
              <p className={styles.checkoutNotice}>
                You will pay on a secure Square checkout page.
              </p>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
