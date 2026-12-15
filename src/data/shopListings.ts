import { soccerBalls, type SoccerBallProduct } from './soccerBalls';

/**
 * A ball that is for sale through a Stripe Payment Link.
 * Stripe hosts the checkout, so the site needs no backend.
 */
export interface ShopListing {
  /** The `id` of a ball in `soccerBalls`. */
  ballId: string;
  /** The price in whole Australian dollars. Keep it equal to the Stripe price. */
  priceAud: number;
  /**
   * The Stripe Payment Link URL, for example `https://buy.stripe.com/...`.
   * For a one-off ball, set the link to stop after 1 payment in Stripe.
   */
  paymentLink: string;
}

export interface ShopItem extends ShopListing {
  ball: SoccerBallProduct;
}

/**
 * Add a listing here to put a ball on sale.
 * Remove the listing when the ball is sold.
 */
export const shopListings: ShopListing[] = [];

export function resolveShopItems(listings: ShopListing[]): ShopItem[] {
  return listings.flatMap((listing) => {
    const ball = soccerBalls.find((item) => item.id === listing.ballId);
    const validLink = listing.paymentLink.startsWith('https://buy.stripe.com/');
    return ball && validLink ? [{ ...listing, ball }] : [];
  });
}

export function formatAud(price: number) {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    maximumFractionDigits: 0,
  }).format(price);
}
