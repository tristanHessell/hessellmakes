import type { Money } from './types.ts';

// Calculate the shipping for an order from the rate of each ball.
// The cart page and the checkout function share this rule.
// Thus the buyer sees the same total on the site and on the Square page.
export function totalShipping(rates: Money[]): Money {
  return {
    amount: rates.reduce((total, rate) => total + rate.amount, 0),
    currency: 'AUD',
  };
}
