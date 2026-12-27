import type { Money } from '../api/types';

export function formatMoney(money: Money): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: money.currency,
  }).format(money.amount / 100);
}
