import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  checkoutUnavailableReason,
  getShopProducts,
  releaseCheckout,
  startCheckout,
} from '../api/client';
import { redirectTo } from '../api/redirect';
import type { ShopProduct } from '../api/types';
import { soccerBalls, type SoccerBallProduct } from '../data/soccerBalls';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import { ExternalLink } from '../components/ExternalLink';
import styles from './Shop.module.css';

interface ShopItem extends ShopProduct {
  ball: SoccerBallProduct;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: ShopItem[] };

type CheckoutState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'unavailable'; reason: 'sold_out' | 'reserved' }
  | { status: 'error' };

const ETSY_URL = 'https://www.etsy.com/au/shop/Hessellmakes';

function formatPrice(unitAmount: number, currency: string) {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: unitAmount % 100 === 0 ? 0 : 2,
  }).format(unitAmount / 100);
}

// Join the live stock from the API with the ball details on the site.
function toItems(products: ShopProduct[]): ShopItem[] {
  return products.flatMap((product) => {
    const ball = soccerBalls.find((item) => item.id === product.ballId);
    return ball ? [{ ...product, ball }] : [];
  });
}

export function Shop() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedItem, setSelectedItem] = useState<ShopItem | null>(null);
  const [checkout, setCheckout] = useState<CheckoutState>({ status: 'idle' });
  const [searchParams] = useSearchParams();
  const checkoutResult = searchParams.get('checkout');
  const cancelledSession = searchParams.get('session_id');
  const dialogRef = useRef<HTMLDialogElement>(null);

  useSeo({
    noindex: !siteRoutes.shop.indexable,
    title: 'Shop',
    description:
      'Buy pre-made leather soccer balls from HessellMakes, hand-stitched in Perth, Western Australia.',
  });

  // A visitor who leaves the Stripe page returns here.
  // Release the reservation so another visitor can buy the ball.
  useEffect(() => {
    if (checkoutResult !== 'cancelled' || !cancelledSession) {
      return;
    }
    releaseCheckout({ sessionId: cancelledSession })
      .catch(() => undefined)
      .finally(() => setReloadKey((key) => key + 1));
  }, [checkoutResult, cancelledSession]);

  useEffect(() => {
    const controller = new AbortController();
    getShopProducts(controller.signal)
      .then(({ products }) =>
        setLoad({ status: 'ready', items: toItems(products) }),
      )
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoad({ status: 'error' });
        }
      });
    return () => controller.abort();
  }, [reloadKey]);

  function openItem(item: ShopItem) {
    setSelectedItem(item);
    setCheckout({ status: 'idle' });
    dialogRef.current?.showModal();
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) {
      dialogRef.current?.close();
    }
  }

  async function buy(item: ShopItem) {
    setCheckout({ status: 'starting' });
    try {
      const { url } = await startCheckout({ ballId: item.ballId });
      redirectTo(url);
    } catch (error) {
      const reason = checkoutUnavailableReason(error);
      setCheckout(
        reason ? { status: 'unavailable', reason } : { status: 'error' },
      );
      if (reason) {
        setReloadKey((key) => key + 1);
      }
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <h1>Shop</h1>
        <p className={styles.lead}>
          Made by hand. Chosen by you. Explore our pre-made leather soccer
          balls, each with its own colours, character and story.
        </p>
      </header>

      {checkoutResult === 'success' && (
        <p role="status" className={styles.notice}>
          Thank you for your order! A receipt is on its way to your email.
        </p>
      )}
      {checkoutResult === 'cancelled' && (
        <p role="status" className={styles.notice}>
          Your checkout was cancelled. You have not been charged.
        </p>
      )}

      {load.status === 'loading' && (
        <p role="status" className={styles.loading}>
          Loading the shop…
        </p>
      )}

      {(load.status === 'error' ||
        (load.status === 'ready' && load.items.length === 0)) && (
        <div className={styles.availability}>
          <strong>
            {load.status === 'error'
              ? 'The shop could not be loaded right now.'
              : 'Nothing is for sale online right now.'}
          </strong>
          <span>Shop current stock on Etsy, or request a custom ball.</span>
          <ExternalLink href={ETSY_URL} label="Visit Etsy" />
        </div>
      )}

      {load.status === 'ready' && load.items.length > 0 && (
        <section aria-labelledby="collection-heading">
          <div className={styles.sectionHeading}>
            <h2 id="collection-heading">For sale now</h2>
            <p>
              Each ball is hand-made in small numbers. Checkout is handled
              securely by Stripe.
            </p>
          </div>
          <ul className={styles.grid}>
            {load.items.map((item) => (
              <li key={item.ballId} className={styles.product}>
                <img
                  src={item.ball.imageSrc}
                  alt={item.ball.imageAlt}
                  width="480"
                  height="480"
                  className={styles.productImage}
                />
                <div className={styles.productInfo}>
                  <p className={styles.eyebrow}>Hand-stitched leather</p>
                  <h3>{item.ball.name}</h3>
                  <p className={styles.description}>{item.ball.description}</p>
                  <p className={styles.priceNote}>
                    {formatPrice(item.unitAmount, item.currency)}
                    {item.status === 'reserved' && (
                      <span className={styles.reserved}>
                        {' '}
                        · In someone’s cart
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => openItem(item)}
                  >
                    View {item.ball.name}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="shop-ball-title"
        onClose={() => setSelectedItem(null)}
        onClick={handleBackdropClick}
      >
        {selectedItem && (
          <div className={styles.dialogContent}>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
            >
              &times;
            </button>
            <img
              src={selectedItem.ball.imageSrc}
              alt={selectedItem.ball.imageAlt}
              width="480"
              height="480"
              className={styles.productImage}
            />
            <div>
              <p className={styles.eyebrow}>Hand-stitched leather</p>
              <h2 id="shop-ball-title">{selectedItem.ball.name}</h2>
              <p className={styles.description}>
                {selectedItem.ball.description}
              </p>
              <p className={styles.priceNote}>
                {formatPrice(selectedItem.unitAmount, selectedItem.currency)}
              </p>
              <button
                type="button"
                className={styles.purchaseButton}
                disabled={checkout.status === 'starting'}
                aria-describedby="checkout-notice"
                onClick={() => void buy(selectedItem)}
              >
                {checkout.status === 'starting'
                  ? 'Opening checkout…'
                  : 'Buy now'}
              </button>
              <p
                id="checkout-notice"
                className={styles.checkoutNotice}
                role={checkout.status === 'idle' ? undefined : 'alert'}
              >
                {checkout.status === 'unavailable' &&
                checkout.reason === 'sold_out'
                  ? 'Sorry, this ball has just sold.'
                  : checkout.status === 'unavailable'
                    ? 'Someone else is checking out this ball right now. Please try again in about 30 minutes.'
                    : checkout.status === 'error'
                      ? 'The checkout could not be opened. Please try again.'
                      : 'You will go to Stripe to pay securely. We hold the ball for you for 30 minutes.'}
              </p>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
