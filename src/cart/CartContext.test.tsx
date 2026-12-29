import { act, fireEvent, render, screen } from '@testing-library/react';
import { CartProvider, useCart } from './CartContext';

const KEY = 'hessellmakes-cart';

function Probe() {
  const { items, count, isFull, setQuantity } = useCart();
  return (
    <>
      <output>
        {items.map((item) => `${item.variationId}${item.quantity}`).join(',')}
      </output>
      <p>Count {count}</p>
      {[0, 2, 9, 10].map((quantity) => (
        <button key={quantity} onClick={() => setQuantity('B', quantity)}>
          Set {quantity}
        </button>
      ))}
      {isFull && <p>Full</p>}
    </>
  );
}

function renderCart(stored?: string) {
  if (stored !== undefined) window.localStorage.setItem(KEY, stored);
  render(
    <CartProvider>
      <Probe />
    </CartProvider>,
  );
}

const oneA = '[{"variationId":"A","quantity":1}]';

describe('CartProvider', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it('adds, changes, and removes a quantity', () => {
    renderCart(oneA);
    fireEvent.click(screen.getByText('Set 2'));
    expect(screen.getByRole('status')).toHaveTextContent('A1,B2');
    expect(screen.getByText('Count 3')).toBeVisible();
    fireEvent.click(screen.getByText('Set 9'));
    expect(screen.getByRole('status')).toHaveTextContent('A1,B9');
    expect(screen.getByText('Full')).toBeVisible();
    fireEvent.click(screen.getByText('Set 0'));
    expect(window.localStorage.getItem(KEY)).toBe(oneA);
  });

  it('does not hold more balls than an order permits', () => {
    renderCart(oneA);
    fireEvent.click(screen.getByText('Set 10'));
    expect(screen.getByRole('status')).toHaveTextContent(/^A1$/);
  });

  it.each([
    'not json',
    '{"a":1}',
    '["A"]',
    '[{"variationId":"A","quantity":0}]',
    '[{"variationId":"A","quantity":11}]',
    '[{"variationId":"A","quantity":1},{"variationId":"A","quantity":1}]',
    '[{"variationId":"A","quantity":1,"customisation":" "}]',
    '[{"variationId":"A","quantity":1,"customisation":5}]',
  ])('ignores the bad stored value %s', (stored) => {
    renderCart(stored);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('keeps balls with different customisation text apart', () => {
    renderCart(
      '[{"variationId":"B","quantity":1,"customisation":"Red"},{"variationId":"B","quantity":1,"customisation":"Blue"}]',
    );
    fireEvent.click(screen.getByText('Set 2'));
    expect(screen.getByRole('status')).toHaveTextContent('B1,B1,B2');
  });

  it('follows a change from another tab', () => {
    renderCart();
    window.localStorage.setItem(KEY, oneA);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('A1');
  });
});
