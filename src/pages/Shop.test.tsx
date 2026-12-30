import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { CartProvider } from '../cart/CartContext';
import { Shop } from './Shop';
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
        stock: 2,
        available: true,
        ballSize: 'size5',
        digital: false,
        custom: false,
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
        ballSize: null,
        digital: false,
        custom: false,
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
    return new Response(null, { status: 404 });
  });
}

function Search() {
  return <output>{useLocation().search}</output>;
}

function renderShop(path = '/shop') {
  return render(
    <CartProvider>
      <MemoryRouter initialEntries={[path]}>
        <Shop />
        <Search />
      </MemoryRouter>
    </CartProvider>,
  );
}

describe('Shop', () => {
  beforeEach(() => window.localStorage.clear());

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('lists the Square products with prices and sold-out state', async () => {
    mockShop();
    renderShop();
    expect(
      await screen.findByRole('heading', { name: 'Triple Truchet Tile' }),
    ).toBeVisible();
    expect(screen.getByText('$250.00')).toBeVisible();
    expect(screen.getByText('Sold out')).toBeVisible();
    expect(
      screen.queryByText('The pre-made collection'),
    ).not.toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'index, follow',
    );
  });

  it('shows the Etsy link when the shop API fails', async () => {
    mockFetch(() => new Response(null, { status: 503 }));
    renderShop();
    expect(
      await screen.findByText('The online shop is not available right now.'),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Visit Etsy/ })).toHaveAttribute(
      'href',
      'https://www.etsy.com/au/shop/Hessellmakes',
    );
  });

  it('adds balls to the cart up to the stock', async () => {
    mockShop();
    const { container } = renderShop();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Triple Truchet Tile' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Triple Truchet Tile' });
    expect(
      within(dialog).getByText(
        /cart shows the shipping price for your country/,
      ),
    ).toBeVisible();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Add to cart' }),
    );
    expect(
      within(dialog).getByRole('link', { name: 'View cart' }),
    ).toBeVisible();
    expect(window.localStorage.getItem('hessellmakes-cart')).toBe(
      '[{"variationId":"A-V","quantity":1}]',
    );
    expect(
      within(dialog).queryByLabelText('Customisation details'),
    ).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
    expect(within(dialog).getByText(/1 in your cart/)).toBeVisible();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Add to cart' }),
    );
    expect(
      within(dialog).getByText(/2 in your cart.*no more of this ball/),
    ).toBeVisible();
    expect(
      within(dialog).getByRole('button', { name: 'Add to cart' }),
    ).toBeDisabled();
  });

  it('needs the customisation text of a custom ball', async () => {
    const [ball] = products;
    mockFetch(() =>
      Response.json({
        products: [
          {
            ...ball,
            variations: [{ ...ball.variations[0], stock: 3, custom: true }],
          },
        ],
      }),
    );
    const { container } = renderShop();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Triple Truchet Tile' }),
    );
    const add = screen.getByRole('button', { name: 'Add to cart' });
    const details = screen.getByLabelText('Customisation details');
    await expectNoA11yViolations(container);

    fireEvent.click(add);
    fireEvent.change(details, { target: { value: '  ' } });
    fireEvent.click(add);
    expect(window.localStorage.getItem('hessellmakes-cart')).toBeNull();

    for (const text of ['Red', 'Red ', 'Blue']) {
      fireEvent.change(details, { target: { value: text } });
      fireEvent.click(add);
      expect(details).toHaveValue('');
    }
    expect(
      JSON.parse(window.localStorage.getItem('hessellmakes-cart') ?? ''),
    ).toEqual([
      { variationId: 'A-V', quantity: 2, customisation: 'Red' },
      { variationId: 'A-V', quantity: 1, customisation: 'Blue' },
    ]);
    expect(screen.getByText(/3 in your cart.*no more of this/)).toBeVisible();
    expect(add).toBeDisabled();
  });

  it('opens the dialog from a click on any part of the item', async () => {
    mockShop();
    renderShop();
    const button = await screen.findByRole('button', {
      name: 'Triple Truchet Tile',
    });
    const item = button.closest('li')!;
    item.scrollIntoView({ block: 'center' });
    const box = item.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const imagePoint = document.elementFromPoint(x, box.top + 20);
    const pricePoint = document.elementFromPoint(x, box.bottom - 20);
    expect(imagePoint).toBe(button);
    expect(pricePoint).toBe(button);
    fireEvent.click(imagePoint!);
    expect(
      screen.getByRole('dialog', { name: 'Triple Truchet Tile' }),
    ).toBeVisible();
  });

  it('clears the cart once after a payment', async () => {
    window.localStorage.setItem(
      'hessellmakes-cart',
      '[{"variationId":"A-V","quantity":1}]',
    );
    mockShop();
    renderShop('/shop?checkout=complete');
    expect(screen.getByText('Thank you for your order.')).toBeVisible();
    expect(window.localStorage.getItem('hessellmakes-cart')).toBe('[]');
    await screen.findByRole('heading', { name: 'SK100' });
    // The page removes the parameter, so a refresh keeps a new cart.
    expect(screen.queryByText(/checkout=complete/)).not.toBeInTheDocument();
  });

  it('disables the purchase of a sold-out ball', async () => {
    mockShop();
    renderShop();
    fireEvent.click(await screen.findByRole('button', { name: 'SK100' }));
    const dialog = screen.getByRole('dialog', { name: 'SK100' });
    expect(
      within(dialog).getByRole('button', { name: 'Sold out' }),
    ).toBeDisabled();
    fireEvent.click(dialog);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('disables the purchase of a ball without a size', async () => {
    const [ball] = products;
    mockFetch(() =>
      Response.json({
        products: [
          { ...ball, variations: [{ ...ball.variations[0], ballSize: null }] },
        ],
      }),
    );
    const { container } = renderShop();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Triple Truchet Tile' }),
    );
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    expect(screen.getByText(/not available to buy online yet/)).toBeVisible();
    await expectNoA11yViolations(container);
  });

  it('sells a digital item without a size', async () => {
    const [ball] = products;
    const [variation] = ball.variations;
    mockFetch(() =>
      Response.json({
        products: [
          {
            ...ball,
            variations: [{ ...variation, ballSize: null, digital: true }],
          },
        ],
      }),
    );
    const { container } = renderShop();
    fireEvent.click(await screen.findByRole('button', { name: ball.name }));
    expect(screen.getByText(/no shipping to pay/i)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await expectNoA11yViolations(container);
  });

  it('has no accessibility violations in the list or product details', async () => {
    mockShop();
    const { container } = renderShop();
    await screen.findByRole('heading', { name: 'SK100' });
    await expectNoA11yViolations(container);
    fireEvent.click(
      screen.getByRole('button', { name: 'Triple Truchet Tile' }),
    );
    await expectNoA11yViolations(container);
  });

  it('opens the custom ball form and keeps the text after a close', async () => {
    mockShop();
    const { container } = renderShop();
    await screen.findByRole('heading', { name: 'SK100' });
    const openButton = screen.getByRole('button', {
      name: 'Order a custom ball',
    });
    fireEvent.click(openButton);
    const dialog = screen.getByRole('dialog', { name: 'Order a custom ball' });
    const form = dialog.querySelector('form');
    expect(form).toHaveAttribute('method', 'POST');
    expect(form?.querySelector('[name="form-name"]')).toHaveValue('order');
    await expectNoA11yViolations(container);

    fireEvent.change(within(dialog).getByLabelText('Your name'), {
      target: { value: 'Sam' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(openButton);
    expect(within(dialog).getByLabelText('Your name')).toHaveValue('Sam');
    fireEvent.click(dialog);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('offers the custom ball form when the shop API fails', async () => {
    mockFetch(() => new Response(null, { status: 503 }));
    renderShop();
    await screen.findByText('The online shop is not available right now.');
    expect(
      screen.getByRole('button', { name: 'Order a custom ball' }),
    ).toBeVisible();
  });

  it('has no accessibility violations in the error state', async () => {
    mockFetch(() => new Response(null, { status: 503 }));
    const { container } = renderShop();
    await screen.findByText('The online shop is not available right now.');
    await expectNoA11yViolations(container);
  });
});
