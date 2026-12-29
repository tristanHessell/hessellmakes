import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { expectNoA11yViolations } from '../testUtils/a11y';
import { Privacy } from './Privacy';

describe('Privacy', () => {
  it('shows the page heading and the contact address', () => {
    render(<Privacy />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Privacy' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'hessellmakes@gmail.com' }),
    ).toHaveAttribute('href', 'mailto:hessellmakes@gmail.com');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Privacy />);
    await expectNoA11yViolations(container);
  });
});
