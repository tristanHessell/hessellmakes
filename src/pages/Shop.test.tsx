import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Shop } from './Shop';
import { soccerBalls } from '../data/soccerBalls';
import type { ShopListing } from '../data/shopListings';
import { expectNoA11yViolations } from '../testUtils/a11y';

const listings: ShopListing[] = [
  {
    ballId: soccerBalls[0].id,
    priceAud: 250,
    paymentLink: 'https://buy.stripe.com/test_first',
  },
  {
    ballId: soccerBalls[1].id,
    priceAud: 320,
    paymentLink: 'https://buy.stripe.com/test_second',
  },
  {
    ballId: 'missing-ball',
    priceAud: 1,
    paymentLink: 'https://buy.stripe.com/x',
  },
  {
    ballId: soccerBalls[2].id,
    priceAud: 1,
    paymentLink: 'https://example.com/not-stripe',
  },
];

describe('Shop', () => {
  it('shows the Etsy notice when nothing is for sale', () => {
    render(<Shop listings={[]} />);
    expect(screen.getByRole('heading', { name: 'Shop' })).toBeInTheDocument();
    expect(
      screen.getByText('Nothing is for sale online right now.'),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Visit Etsy/ })).toHaveAttribute(
      'href',
      'https://www.etsy.com/au/shop/Hessellmakes',
    );
    expect(
      screen.queryByRole('heading', { name: 'For sale now' }),
    ).not.toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
  });

  it('lists only valid listings with their prices', () => {
    render(<Shop listings={listings} />);
    expect(screen.getByRole('heading', { name: 'For sale now' })).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('$250')).toBeVisible();
    expect(screen.getByText('$320')).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: soccerBalls[2].name }),
    ).not.toBeInTheDocument();
  });

  it('opens product details with a Stripe checkout link', () => {
    render(<Shop listings={listings} />);
    const ball = soccerBalls[1];
    const opener = screen.getByRole('button', { name: `View ${ball.name}` });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: ball.name });
    expect(
      within(dialog).getByRole('img', { name: ball.imageAlt }),
    ).toBeVisible();
    expect(
      within(dialog).getByRole('link', { name: 'Buy now' }),
    ).toHaveAttribute('href', 'https://buy.stripe.com/test_second');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('closes on a backdrop click and shows the next selected ball', () => {
    render(<Shop listings={listings} />);
    const [first, second] = soccerBalls;
    fireEvent.click(screen.getByRole('button', { name: `View ${first.name}` }));
    fireEvent.click(screen.getByRole('dialog', { name: first.name }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: `View ${second.name}` }),
    );
    expect(screen.getByRole('dialog', { name: second.name })).toBeVisible();
  });

  it('has no accessibility violations in each state', async () => {
    const empty = render(<Shop listings={[]} />);
    await expectNoA11yViolations(empty.container);
    empty.unmount();
    const { container } = render(<Shop listings={listings} />);
    await expectNoA11yViolations(container);
    fireEvent.click(
      screen.getByRole('button', { name: `View ${soccerBalls[0].name}` }),
    );
    await expectNoA11yViolations(container);
  });
});
