import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { BallSize, ShopProduct } from '../api/types';
import { CartProvider } from '../cart/CartContext';
import { expectNoA11yViolations } from '../testUtils/a11y';
import { Cart } from './Cart';

const KEY = 'hessellmakes-cart';

function product(
  id: string,
  price: number,
  ballSize: BallSize,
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
        ball: { size: ballSize, grams: ballSize === 'mini' ? 500 : 1000 },
      },
    ],
  };
}

const products = [
  product('A', 30000, 'fullSize', 1),
  product('B', 6500, 'mini', 3),
];

const countries = [
  { code: 'AU', name: 'Australia' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'US', name: 'United States' },
];

// Charge different test prices, so each total is different.
function quote(url: string): Response {
  const query = new URL(url, window.location.origin).searchParams;
  const [mini, fullSize] =
    query.get('country') === 'AU' ? [1000, 1500] : [2000, 2500];
  // The query has a list of weights for each size.
  const count = (size: string, grams: string) =>
    query
      .get(size)!
      .split(',')
      .filter((weight) => weight === grams).length;
  const amount =
    count('mini', '500') * mini + count('fullSize', '1000') * fullSize;
  return Response.json({ shipping: { amount, currency: 'AUD' } });
}

function renderCart(
  ids: string[],
  checkout: () => Response,
  handlers: {
    shipping?: (url: string) => Response;
    countries?: () => Response;
  } = {},
) {
  window.localStorage.setItem(
    KEY,
    JSON.stringify(ids.map((variationId) => ({ variationId, quantity: 1 }))),
  );
  const fetchSpy = vi
    .spyOn(window, 'fetch')
    .mockImplementation(async (input) => {
      const url = String(input);
      if (url === '/api/shop/products') return Response.json({ products });
      if (url === '/api/shop/countries') {
        return handlers.countries?.() ?? Response.json({ countries });
      }
      if (url.startsWith('/api/shop/shipping?')) {
        return (handlers.shipping ?? quote)(url);
      }
      return checkout();
    });
  const view = render(
    <CartProvider>
      <MemoryRouter>
        <Cart />
      </MemoryRouter>
    </CartProvider>,
  );
  return { ...view, fetchSpy };
}

// The button is not active until the shipping price loads.
async function clickCheckout() {
  const button = await screen.findByRole('button', { name: 'Checkout' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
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
    expect(await screen.findByText('$25.00')).toBeVisible();
    expect(screen.getByText('$390.00')).toBeVisible();
    await expectNoA11yViolations(container);

    fireEvent.change(screen.getByLabelText('Deliver to'), {
      target: { value: 'NZ' },
    });
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    expect(await screen.findByText('$45.00')).toBeVisible();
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
            country: 'NZ',
          }),
        }),
      ),
    );
    await waitFor(() => expect(window.location.hash).toBe('#square-checkout'));
  });

  it('adds the US duty only for a buyer in the USA', async () => {
    const { container } = renderCart(['A-V', 'B-V'], success);
    expect(await screen.findByText('$390.00')).toBeVisible();
    expect(screen.queryByText('US duty')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Deliver to'), {
      target: { value: 'US' },
    });
    // The balls cost $365, the shipping is $45, and the duty is 13.75%.
    expect(await screen.findByText('$460.19')).toBeVisible();
    expect(screen.getByText('US duty')).toBeVisible();
    expect(screen.getByText('$50.19')).toBeVisible();
    await expectNoA11yViolations(container);

    fireEvent.change(screen.getByLabelText('Deliver to'), {
      target: { value: 'NZ' },
    });
    expect(await screen.findByText('$410.00')).toBeVisible();
    expect(screen.queryByText('US duty')).not.toBeInTheDocument();
  });

  it('blocks the checkout until the buyer removes a sold ball', async () => {
    const { container } = renderCart(['A-V', 'B-V'], () =>
      Response.json(
        { error: 'x', unavailable: [{ variationId: 'A-V', quantity: 0 }] },
        { status: 409 },
      ),
    );
    await clickCheckout();
    expect(await screen.findByText('No longer available')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectNoA11yViolations(container);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Ball A' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(await screen.findByText('$75.00')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled();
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
    expect(await screen.findByText('$30.00')).toBeVisible();
    expect(screen.getByText('$225.00')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Checkout' }));
    expect(await screen.findByText('Only 2 left in stock')).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/shop/checkout',
      expect.objectContaining({
        body: JSON.stringify({
          items: [{ variationId: 'B-V', quantity: 3 }],
          country: 'AU',
        }),
      }),
    );
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectNoA11yViolations(container);

    fireEvent.change(quantity, { target: { value: '2' } });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled(),
    );
  });

  it('blocks the checkout for a ball that left the catalogue', async () => {
    renderCart(['GONE'], success);
    expect(await screen.findByText('No longer available')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  it('shows an error when the checkout fails', async () => {
    renderCart(['A-V'], () => new Response(null, { status: 502 }));
    await clickCheckout();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /could not open/i,
    );
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });

  it('blocks the checkout when the country has no delivery', async () => {
    const { container } = renderCart(['A-V'], success, {
      shipping: () => Response.json({ shipping: null }),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /does not deliver to this country/i,
    );
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectNoA11yViolations(container);
  });

  it('gets the shipping price again after an error', async () => {
    let working = false;
    const { container } = renderCart(['A-V'], success, {
      shipping: (url) =>
        working ? quote(url) : new Response(null, { status: 502 }),
    });
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectNoA11yViolations(container);

    working = true;
    fireEvent.click(retry);
    expect(await screen.findByText('$315.00')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });

  it('delivers to Australia when the country list fails', async () => {
    const { container } = renderCart(['A-V'], success, {
      countries: () => new Response(null, { status: 502 }),
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /other countries could not load/i,
    );
    expect(screen.getByLabelText('Deliver to')).toHaveValue('AU');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Checkout' })).toBeEnabled(),
    );
    await expectNoA11yViolations(container);
  });
});
