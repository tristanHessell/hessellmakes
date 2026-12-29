import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { expectNoA11yViolations } from '../testUtils/a11y';
import { ShippingReturns } from './ShippingReturns';

describe('ShippingReturns', () => {
  it('shows the page heading and the contact address', () => {
    render(<ShippingReturns />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Shipping and returns' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'hessellmakes@gmail.com' }),
    ).toHaveAttribute('href', 'mailto:hessellmakes@gmail.com');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<ShippingReturns />);
    await expectNoA11yViolations(container);
  });
});
