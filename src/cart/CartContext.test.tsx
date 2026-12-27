import { act, fireEvent, render, screen } from '@testing-library/react';
import { CartProvider, useCart } from './CartContext';

const KEY = 'hessellmakes-cart';

function Probe() {
  const { variationIds, isFull, addItem, removeItem } = useCart();
  return (
    <>
      <output>{variationIds.join(',')}</output>
      <button onClick={() => addItem('B')}>Add</button>
      <button onClick={() => removeItem('A')}>Remove</button>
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

describe('CartProvider', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it('stores each ball once', () => {
    renderCart('["A"]');
    fireEvent.click(screen.getByText('Add'));
    fireEvent.click(screen.getByText('Add'));
    expect(screen.getByRole('status')).toHaveTextContent('A,B');
    fireEvent.click(screen.getByText('Remove'));
    expect(window.localStorage.getItem(KEY)).toBe('["B"]');
  });

  it.each(['not json', '{"a":1}', '[1,null]'])(
    'ignores the bad stored value %s',
    (stored) => {
      renderCart(stored);
      expect(screen.getByRole('status')).toBeEmptyDOMElement();
    },
  );

  it('does not add a ball to a full cart', () => {
    renderCart(JSON.stringify(Array.from({ length: 10 }, (_, i) => `ID${i}`)));
    fireEvent.click(screen.getByText('Add'));
    expect(screen.getByText('Full')).toBeVisible();
    expect(screen.getByRole('status')).not.toHaveTextContent('B');
  });

  it('follows a change from another tab', () => {
    renderCart();
    window.localStorage.setItem(KEY, '["Z"]');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Z');
  });
});
