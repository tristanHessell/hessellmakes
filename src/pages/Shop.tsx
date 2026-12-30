import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  MAX_CUSTOMISATION_LENGTH,
  isSameLine,
  type Money,
  type ShopProduct,
} from '../api/types';
import { useCart } from '../cart/CartContext';
import { useSeo } from '../hooks/useSeo';
import { useShopProducts } from '../hooks/useShopProducts';
import { siteRoutes } from '../siteRoutes';
import { BallImage } from '../components/BallImage';
import { ExternalLink } from '../components/ExternalLink';
import { OrderForm } from '../components/OrderForm';
import { formatMoney } from '../utils/formatMoney';
import styles from './Shop.module.css';

const ETSY_URL = 'https://www.etsy.com/au/shop/Hessellmakes';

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

export function Shop() {
  const loadState = useShopProducts();
  const { items, isFull, setQuantity, clearCart } = useCart();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState<ShopProduct | null>(null);
  const [variationId, setVariationId] = useState('');
  // The text remains when a buyer closes the dialog.
  const [customisation, setCustomisation] = useState('');
  const [completed] = useState(
    () => searchParams.get('checkout') === 'complete',
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  const customDialogRef = useRef<HTMLDialogElement>(null);

  useSeo({
    noindex: !siteRoutes.shop.indexable,
    title: 'Shop',
    description:
      'Buy pre-made leather soccer balls from HessellMakes, hand-stitched in Perth, Western Australia.',
  });

  // Square adds the parameter after a payment.
  // Remove it, so a later page refresh does not clear a new cart.
  const returned = searchParams.has('checkout');
  useEffect(() => {
    if (!returned) return;
    if (completed) clearCart();
    setSearchParams({}, { replace: true });
  }, [returned, completed, clearCart, setSearchParams]);

  function openProduct(product: ShopProduct) {
    setSelected(product);
    const firstAvailable =
      product.variations.find((variation) => variation.available) ??
      product.variations[0];
    setVariationId(firstAvailable.id);
    dialogRef.current?.showModal();
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      event.currentTarget.close();
    }
  }

  const selectedVariation = selected?.variations.find(
    (variation) => variation.id === variationId,
  );
  const canBuy = Boolean(
    selectedVariation?.available &&
    selectedVariation.price &&
    (selectedVariation.ballSize || selectedVariation.digital),
  );
  const inCart = items
    .filter((item) => item.variationId === variationId)
    .reduce((total, { quantity }) => total + quantity, 0);
  const stock = selectedVariation?.stock ?? null;
  const hasAllStock = canBuy && stock !== null && inCart >= stock;

  function addToCart(event: FormEvent) {
    event.preventDefault();
    const line = {
      variationId,
      customisation: selectedVariation?.custom
        ? customisation.trim()
        : undefined,
    };
    const quantity =
      items.find((item) => isSameLine(item, line))?.quantity ?? 0;
    setQuantity(variationId, quantity + 1, line.customisation);
    if (selectedVariation?.custom) setCustomisation('');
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

      {completed && (
        <p role="status" className={styles.notice}>
          <strong>Thank you for your order.</strong> Square will email your
          receipt. We will be in touch when your ball ships.
        </p>
      )}

      <section aria-label="Pre-made balls">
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
                <BallImage
                  imageUrl={product.imageUrl}
                  alt=""
                  size={480}
                  className={styles.productImage}
                />
                <div className={styles.productInfo}>
                  <p className={styles.eyebrow}>Hand-stitched leather</p>
                  <h2>
                    {/* The CSS extends the click area of this button to the full item. */}
                    <button
                      type="button"
                      className={styles.productButton}
                      aria-haspopup="dialog"
                      onClick={() => openProduct(product)}
                    >
                      {product.name}
                    </button>
                  </h2>
                  <p className={styles.description}>{product.description}</p>
                  <p className={styles.priceNote}>
                    {isSoldOut(product) ? 'Sold out' : priceLabel(product)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="custom-heading" className={styles.custom}>
        <div className={styles.sectionHeading}>
          <h2 id="custom-heading">Custom balls</h2>
          <p>
            Have your own idea for a ball? Tell us about the colours, design and
            story, and we will reply by email.
          </p>
        </div>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => customDialogRef.current?.showModal()}
        >
          Order a custom ball
        </button>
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
            <BallImage
              imageUrl={selected.imageUrl}
              alt={selected.name}
              size={480}
              className={styles.productImage}
            />
            <form onSubmit={addToCart}>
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
              {canBuy && (
                <p className={styles.checkoutNotice}>
                  {selectedVariation?.digital
                    ? 'This is a digital item, so there is no shipping to pay.'
                    : 'Your cart shows the shipping price for your country.'}
                </p>
              )}
              {selectedVariation?.available && !canBuy && (
                <p className={styles.checkoutNotice}>
                  This ball is not available to buy online yet. Please contact
                  us through the Order page.
                </p>
              )}
              {canBuy && selectedVariation?.custom && (
                <div className={styles.optionLabel}>
                  <label htmlFor="shop-customisation">
                    Customisation details
                  </label>
                  <textarea
                    id="shop-customisation"
                    className={styles.select}
                    rows={4}
                    maxLength={MAX_CUSTOMISATION_LENGTH}
                    placeholder="Tell us the colours, team or text you want on your ball."
                    aria-describedby="shop-customisation-help"
                    required
                    value={customisation}
                    onChange={(event) => {
                      // Spaces alone do not describe a ball.
                      const { value } = event.target;
                      setCustomisation(value.trim() === '' ? '' : value);
                    }}
                  />
                  <p id="shop-customisation-help" className={styles.helpText}>
                    Up to {MAX_CUSTOMISATION_LENGTH} characters. We include this
                    text with your order.
                  </p>
                </div>
              )}
              <button
                type="submit"
                className={styles.purchaseButton}
                disabled={!canBuy || isFull || hasAllStock}
              >
                {selectedVariation?.available ? 'Add to cart' : 'Sold out'}
              </button>
              <p role="status" className={styles.checkoutNotice}>
                {inCart > 0 && `${inCart} in your cart. `}
                {hasAllStock && 'There are no more of this ball in stock. '}
                {canBuy && !hasAllStock && isFull && 'Your cart is full. '}
                {inCart > 0 && (
                  <Link to={`../${siteRoutes.cart.path}`}>View cart</Link>
                )}
              </p>
            </form>
          </div>
        )}
      </dialog>

      {/* The form stays mounted, so the text remains when a buyer closes the dialog. */}
      <dialog
        ref={customDialogRef}
        className={styles.dialog}
        aria-labelledby="custom-ball-title"
        onClick={handleBackdropClick}
      >
        <div className={styles.formDialogContent}>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close"
            onClick={() => customDialogRef.current?.close()}
          >
            &times;
          </button>
          <h2 id="custom-ball-title">Order a custom ball</h2>
          <OrderForm />
        </div>
      </dialog>
    </div>
  );
}
