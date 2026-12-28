import type { Money } from '../api/types.ts';

// The USA charges this duty on most products of Australia since 24 July 2026.
// The legal basis is HTSUS heading 9903.05.23.
// The usual duty on a soccer ball (HTSUS 9506.62.40) is zero.
const DUTY_PERCENT = 12.5;

// Australia Post sends the duty through Zonos.
// Zonos adds a fee, which is this percentage of the duty.
// Zonos also has a small fixed fee for each parcel.
// The shop does not charge the fixed fee to the buyer.
const ZONOS_FEE_PERCENT = 10;

// Puerto Rico is part of the customs territory of the USA.
const DUTY_COUNTRIES = ['US', 'PR'];

// Calculate the duty from the price of the balls, without the shipping.
// Return null when the shop does not collect duty for the country.
// The cart and the checkout both use this function, so their totals agree.
export function usDuty(country: string, subtotal: Money): Money | null {
  if (!DUTY_COUNTRIES.includes(country)) return null;
  const percent = (DUTY_PERCENT * (100 + ZONOS_FEE_PERCENT)) / 100;
  return {
    amount: Math.round((subtotal.amount * percent) / 100),
    currency: subtotal.currency,
  };
}
