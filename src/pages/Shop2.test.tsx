import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { Shop2 } from './Shop2';
import type { ShopProduct } from '../api/types';
import { expectNoA11yViolations } from '../testUtils/a11y';

const products: ShopProduct[] = [
  {
    id: 'A',
    name: 'Triple Truchet Tile',
    description: 'A bold tiled pattern.',
    imageUrl: null,
    variations: [
      {
        id: 'A-V',
        name: 'Regular',
        price: { amount: 25000, currency: 'AUD' },
        stock: 1,
        available: true,
        shipping: {
          australia: { amount: 1500, currency: 'AUD' },
          international: { amount: 2500, currency: 'AUD' },
        },
      },
    ],
  },
  {
    id: 'B',
    name: 'SK100',
    description: 'A classic panel ball.',
    imageUrl: null,
    variations: [
      {
        id: 'B-V',
        name: 'Regular',
        price: { amount: 30000, currency: 'AUD' },
        stock: 0,
        available: false,
        shipping: null,
      },
    ],
  },
];

function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
  return vi
    .spyOn(window, 'fetch')
    .mockImplementation(async (input, init) => handler(String(input), init));
}

function mockShop() {
  return mockFetch((url) => {
    if (url === '/api/shop/products') return Response.json({ products });
    if (url === '/api/shop/checkout') {
      return Response.json({ checkoutUrl: '#square-checkout' });
    }
    return new Response(null, { status: 404 });
  });
}

describe('Shop2', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists the Square products with prices and sold-out state', async () => {
    mockShop();
    render(<Shop2 />);
    expect(
      await screen.findByRole('heading', { name: 'Triple Truchet Tile' }),
    ).toBeVisible();
    expect(screen.getByText('$250.00')).toBeVisible();
    expect(screen.getByText('Sold out')).toBeVisible();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
  });

  it('shows the Etsy link when the shop API fails', async () => {
    mockFetch(() => new Response(null, { status: 503 }));
    render(<Shop2 />);
    expect(
      await screen.findByText('The online shop is not available right now.'),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Visit Etsy/ })).toHaveAttribute(
      'href',
      'https://www.etsy.com/au/shop/Hessellmakes',
    );
  });

  it('sends the selected variation and region to the checkout', async () => {
    const fetchSpy = mockShop();
    render(<Shop2 />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'View Triple Truchet Tile' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Triple Truchet Tile' });
    expect(within(dialog).getByText('Shipping: $15.00')).toBeVisible();
    fireEvent.change(within(dialog).getByLabelText('Deliver to'), {
      target: { value: 'international' },
    });
    expect(within(dialog).getByText('Shipping: $25.00')).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Buy now' }));
    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/shop/checkout',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            variationId: 'A-V',
            quantity: 1,
            region: 'international',
          }),
        }),
      ),
    );
  });

  it('shows an error when the checkout fails', async () => {
    mockFetch((url) =>
      url === '/api/shop/products'
        ? Response.json({ products })
        : new Response(null, { status: 502 }),
    );
    render(<Shop2 />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'View Triple Truchet Tile' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Buy now' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not open/i,
    );
  });

  it('disables the purchase of a sold-out ball', async () => {
    mockShop();
    render(<Shop2 />);
    fireEvent.click(await screen.findByRole('button', { name: 'View SK100' }));
    const dialog = screen.getByRole('dialog', { name: 'SK100' });
    expect(
      within(dialog).getByRole('button', { name: 'Sold out' }),
    ).toBeDisabled();
    fireEvent.click(dialog);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('disables the purchase of a ball without shipping rates', async () => {
    const [ball] = products;
    mockFetch(() =>
      Response.json({
        products: [
          { ...ball, variations: [{ ...ball.variations[0], shipping: null }] },
        ],
      }),
    );
    const { container } = render(<Shop2 />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'View Triple Truchet Tile' }),
    );
    expect(screen.getByRole('button', { name: 'Buy now' })).toBeDisabled();
    expect(screen.getByText(/not available to buy online yet/)).toBeVisible();
    expect(screen.queryByLabelText('Deliver to')).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('has no accessibility violations in the list or product details', async () => {
    mockShop();
    const { container } = render(<Shop2 />);
    await screen.findByRole('heading', { name: 'SK100' });
    await expectNoA11yViolations(container);
    fireEvent.click(
      screen.getByRole('button', { name: 'View Triple Truchet Tile' }),
    );
    await expectNoA11yViolations(container);
  });

  it('has no accessibility violations in the error state', async () => {
    mockFetch(() => new Response(null, { status: 503 }));
    const { container } = render(<Shop2 />);
    await screen.findByText('The online shop is not available right now.');
    await expectNoA11yViolations(container);
  });
});
