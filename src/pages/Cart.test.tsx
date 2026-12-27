import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ShopProduct } from '../api/types';
import { CartProvider } from '../cart/CartContext';
import { expectNoA11yViolations } from '../testUtils/a11y';
import { Cart } from './Cart';

const KEY = 'hessellmakes-cart';

function product(
  id: string,
  price: number,
  australia: number,
  international: number,
  stock: number,
): ShopProduct {
  return {
    id,
    name: `Ball ${id}`,
    description: '',
    imageUrl: null,
    variations: [
      {
        id: `${id}-V`,
        name: 'Regular',
        price: { amount: price, currency: 'AUD' },
        stock,
        available: true,
        shipping: {
          australia: { amount: australia, currency: 'AUD' },
          international: { amount: international, currency: 'AUD' },
        },
      },
    ],
  };
}

const products = [
  product('A', 30000, 1500, 2500, 1),
  product('B', 6500, 1000, 2000, 3),
];

function renderCart(ids: string[], checkout: () => Response) {
  window.localStorage.setItem(
    KEY,
    JSON.stringify(ids.map((variationId) => ({ variationId, quantity: 1 }))),
  );
  const fetchSpy = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async (input) =>
      String(input) === '/api/shop/products'
        ? Response.json({ products })
        : checkout(),
    );
  const view = render(
    <CartProvider>
      <MemoryRouter>
        <Cart />
      </MemoryRouter>
    </CartProvider>,
  );
  return { ...view, fetchSpy };
}

const success = () => Response.json({ checkoutUrl: '#square-checkout' });

describe('Cart', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.history.replaceState({}, '', window.location.pathname);
  });

  it('shows an empty cart', async () => {
    const { container } = renderCart([], success);
    expect(screen.getByText('Your cart is empty.')).toBeVisible();
    await expectNoA11yViolations(container);
  });

  it('adds the prices and the shipping, and sends one order', async () => {
    const { container, fetchSpy } = renderCart(['A-V', 'B-V'], success);
    expect(await screen.findByText('$365.00')).toBeVisible();
    expect(screen.getByText('$25.00')).toBeVisible();
    expect(screen.getByText('$390.00')).toBeVisible();
    await expectNoA11yViolations(container);

    fireEvent.change(screen.getByLabelText('Deliver to'), {
      target: { value: 'international' },
    });
    expect(screen.getByText('$45.00')).toBeVisible();
    expect(screen.getByText('$410.00')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
    await waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/shop/checkout',
        expect.objectContaining({
          body: JSON.stringify({
            items: [
              { variationId: 'A-V', quantity: 1 },
              { variationId: 'B-V', quantity: 1 },
            ],
            region: 'international',
          }),
        }),
      ),
    );
    await waitFor(() => expect(window.location.hash).toBe('#square-checkout'));
  });

  it('blocks the checkout until the buyer removes a sold ball', async () => {
    const { container } = renderCart(['A-V', 'B-V'], () =>
      Response.json(
        { error: 'x', unavailable: [{ variationId: 'A-V', quantity: 0 }] },
        { status: 409 },
      ),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Checkout' }));
    expect(await screen.findByText('No longer available')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectNoA11yViolations(container);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Ball A' }));
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled();
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(screen.getByText('$75.00')).toBeVisible();
  });

  it('changes the quantity up to the stock', async () => {
    const { container, fetchSpy } = renderCart(['B-V'], () =>
      Response.json(
        { error: 'x', unavailable: [{ variationId: 'B-V', quantity: 2 }] },
        { status: 409 },
      ),
    );
    const quantity = await screen.findByLabelText('Quantity of Ball B');
    expect(quantity).toHaveTextContent(/^123$/);
    fireEvent.change(quantity, { target: { value: '3' } });
    expect(screen.getByText('$195.00')).toBeVisible();
    expect(screen.getByText('$30.00')).toBeVisible();
    expect(screen.getByText('$225.00')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
    expect(await screen.findByText('Only 2 left in stock')).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/shop/checkout',
      expect.objectContaining({
        body: JSON.stringify({
          items: [{ variationId: 'B-V', quantity: 3 }],
          region: 'australia',
        }),
      }),
    );
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectNoA11yViolations(container);

    fireEvent.change(quantity, { target: { value: '2' } });
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });

  it('blocks the checkout for a ball that left the catalogue', async () => {
    renderCart(['GONE'], success);
    expect(await screen.findByText('No longer available')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  it('shows an error when the checkout fails', async () => {
    renderCart(['A-V'], () => new Response(null, { status: 502 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Checkout' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not open/i,
    );
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });
});
