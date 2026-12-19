import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Shop } from './Shop';
import { soccerBalls } from '../data/soccerBalls';
import type { ShopProduct } from '../api/types';
import { expectNoA11yViolations } from '../testUtils/a11y';
import { redirectTo } from '../api/redirect';

vi.mock('../api/redirect', () => ({ redirectTo: vi.fn() }));

const [first, second] = soccerBalls;

const products: ShopProduct[] = [
  { ballId: first.id, unitAmount: 25000, currency: 'aud', status: 'available' },
  { ballId: second.id, unitAmount: 32050, currency: 'aud', status: 'reserved' },
  {
    ballId: 'unknown-ball',
    unitAmount: 100,
    currency: 'aud',
    status: 'available',
  },
];

type Handler = (
  url: string,
  init?: RequestInit,
) => Response | Promise<Response>;

function mockApi(handler: Handler) {
  return vi
    .spyOn(window, 'fetch')
    .mockImplementation((input, init) =>
      Promise.resolve(handler(String(input), init)),
    );
}

function productsHandler(list: ShopProduct[]): Handler {
  return (url) =>
    url === '/api/shop/products'
      ? Response.json({ products: list })
      : new Response(null, { status: 404 });
}

function renderShop(path = '/shop') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Shop />
    </MemoryRouter>,
  );
}

describe('Shop', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the Etsy notice when nothing is for sale', async () => {
    mockApi(productsHandler([]));
    renderShop();
    expect(
      await screen.findByText('Nothing is for sale online right now.'),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Visit Etsy/ })).toHaveAttribute(
      'href',
      'https://www.etsy.com/au/shop/Hessellmakes',
    );
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
  });

  it('shows the Etsy notice when the API fails', async () => {
    mockApi(() => new Response(null, { status: 502 }));
    renderShop();
    expect(
      await screen.findByText('The shop could not be loaded right now.'),
    ).toBeVisible();
  });

  it('lists the known balls with live prices and status', async () => {
    mockApi(productsHandler(products));
    renderShop();
    expect(
      await screen.findByRole('heading', { name: 'For sale now' }),
    ).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('$250')).toBeVisible();
    expect(screen.getByText(/\$320\.50/)).toBeVisible();
    expect(screen.getByText(/In someone’s cart/)).toBeVisible();
  });

  it('starts a Stripe checkout for the selected ball', async () => {
    const fetchSpy = mockApi((url, init) =>
      url === '/api/shop/checkout'
        ? Response.json({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' })
        : productsHandler(products)(url, init),
    );
    renderShop();
    const opener = await screen.findByRole('button', {
      name: `View ${first.name}`,
    });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: first.name });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Buy now' }));
    await vi.waitFor(() =>
      expect(redirectTo).toHaveBeenCalledWith(
        'https://checkout.stripe.com/c/pay/cs_test_1',
      ),
    );
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/shop/checkout',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ ballId: first.id }),
      }),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('explains when another visitor holds the ball', async () => {
    mockApi((url, init) =>
      url === '/api/shop/checkout'
        ? Response.json({ error: 'reserved' }, { status: 409 })
        : productsHandler(products)(url, init),
    );
    renderShop();
    fireEvent.click(
      await screen.findByRole('button', { name: `View ${second.name}` }),
    );
    const dialog = screen.getByRole('dialog', { name: second.name });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Buy now' }));
    expect(
      await within(dialog).findByText(
        /someone else is checking out this ball/i,
      ),
    ).toBeVisible();
  });

  it('explains when the ball has just sold', async () => {
    mockApi((url, init) =>
      url === '/api/shop/checkout'
        ? Response.json({ error: 'sold_out' }, { status: 409 })
        : productsHandler(products)(url, init),
    );
    renderShop();
    fireEvent.click(
      await screen.findByRole('button', { name: `View ${first.name}` }),
    );
    const dialog = screen.getByRole('dialog', { name: first.name });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Buy now' }));
    expect(
      await within(dialog).findByText('Sorry, this ball has just sold.'),
    ).toBeVisible();
  });

  it('thanks the visitor after a successful checkout', async () => {
    mockApi(productsHandler([]));
    renderShop('/shop?checkout=success');
    expect(await screen.findByText(/thank you for your order/i)).toBeVisible();
  });

  it('releases the reservation after a cancelled checkout', async () => {
    const fetchSpy = mockApi((url, init) =>
      url === '/api/shop/release'
        ? Response.json({ released: true })
        : productsHandler(products)(url, init),
    );
    renderShop('/shop?checkout=cancelled&session_id=cs_test_9');
    expect(await screen.findByText(/checkout was cancelled/i)).toBeVisible();
    await vi.waitFor(() =>
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/shop/release',
        expect.objectContaining({
          body: JSON.stringify({ sessionId: 'cs_test_9' }),
        }),
      ),
    );
  });

  it('closes on a backdrop click and shows the next selected ball', async () => {
    mockApi(productsHandler(products));
    renderShop();
    fireEvent.click(
      await screen.findByRole('button', { name: `View ${first.name}` }),
    );
    fireEvent.click(screen.getByRole('dialog', { name: first.name }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: `View ${second.name}` }),
    );
    expect(screen.getByRole('dialog', { name: second.name })).toBeVisible();
  });

  it('has no accessibility violations in each state', async () => {
    mockApi(productsHandler([]));
    const empty = renderShop();
    await screen.findByText('Nothing is for sale online right now.');
    await expectNoA11yViolations(empty.container);
    empty.unmount();

    vi.restoreAllMocks();
    mockApi(productsHandler(products));
    const { container } = renderShop();
    await screen.findByRole('heading', { name: 'For sale now' });
    await expectNoA11yViolations(container);
    fireEvent.click(screen.getByRole('button', { name: `View ${first.name}` }));
    await expectNoA11yViolations(container);
  });
});
