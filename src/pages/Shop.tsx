import { useRef, useState, type MouseEvent } from 'react';
import {
  formatAud,
  resolveShopItems,
  shopListings,
  type ShopItem,
  type ShopListing,
} from '../data/shopListings';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import { ExternalLink } from '../components/ExternalLink';
import styles from './Shop.module.css';

interface ShopProps {
  listings?: ShopListing[];
}

export function Shop({ listings = shopListings }: ShopProps) {
  const items = resolveShopItems(listings);
  const [selectedItem, setSelectedItem] = useState<ShopItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useSeo({
    noindex: !siteRoutes.shop.indexable,
    title: 'Shop',
    description:
      'Browse the pre-made leather soccer ball collection from HessellMakes, hand-stitched in Perth, Western Australia. Buy with secure checkout from Stripe, or shop current stock on Etsy.',
  });

  function openItem(item: ShopItem) {
    setSelectedItem(item);
    dialogRef.current?.showModal();
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) {
      dialogRef.current?.close();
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

      {items.length === 0 ? (
        <div className={styles.availability}>
          <strong>Nothing is for sale online right now.</strong>
          <span>Shop current stock on Etsy, or request a custom ball.</span>
          <ExternalLink
            href="https://www.etsy.com/au/shop/Hessellmakes"
            label="Visit Etsy"
          />
        </div>
      ) : (
        <section aria-labelledby="collection-heading">
          <div className={styles.sectionHeading}>
            <h2 id="collection-heading">For sale now</h2>
            <p>
              Each ball is one of a kind. Checkout is handled securely by
              Stripe.
            </p>
          </div>
          <ul className={styles.grid}>
            {items.map((item) => (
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
                  <p className={styles.priceNote}>{formatAud(item.priceAud)}</p>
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
                {formatAud(selectedItem.priceAud)}
              </p>
              <a
                href={selectedItem.paymentLink}
                className={styles.purchaseButton}
                aria-describedby="checkout-notice"
              >
                Buy now
              </a>
              <p id="checkout-notice" className={styles.checkoutNotice}>
                You will go to Stripe to pay securely. Prices are in AUD.
              </p>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
