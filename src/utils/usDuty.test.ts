import { usDuty } from './usDuty';

const aud = (amount: number) => ({ amount, currency: 'AUD' });

describe('usDuty', () => {
  it.each(['US', 'PR'])('adds the duty and the Zonos fee for %s', (country) => {
    expect(usDuty(country, aud(10000))).toEqual(aud(1375));
  });

  it('rounds to a whole cent', () => {
    expect(usDuty('US', aud(6500))).toEqual(aud(894));
  });

  it.each(['AU', 'NZ', 'CA'])('returns null for %s', (country) => {
    expect(usDuty(country, aud(10000))).toBeNull();
  });
});
