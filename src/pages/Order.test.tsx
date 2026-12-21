import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Order } from './Order';
import { expectNoA11yViolations } from '../testUtils/a11y';

describe('Order', () => {
  it('renders the enquiry fields and optional file uploads', () => {
    render(<Order />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Order a custom ball' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Your name')).toBeRequired();
    expect(screen.getByLabelText('Email address')).toHaveAttribute(
      'type',
      'email',
    );
    const location = screen.getByLabelText('Your location (optional)');
    expect(location).toHaveAttribute('type', 'text');
    expect(location).toHaveAttribute('name', 'location');
    expect(location).not.toBeRequired();
    expect(screen.getByLabelText('Describe the ball you want')).toBeRequired();
    expect(
      screen.getByLabelText('Drawings or reference images (optional)'),
    ).toHaveAttribute('multiple');
    expect(screen.getByRole('button', { name: 'Send enquiry' })).toBeVisible();
  });

  it('submits to Netlify with the matching form name', () => {
    render(<Order />);

    const form = screen.getByRole('button', {
      name: 'Send enquiry',
    }).parentElement;
    expect(form).toHaveAttribute('name', 'order');
    expect(form).toHaveAttribute('method', 'POST');
    expect(form).toHaveAttribute('data-netlify', 'true');
    expect(form).toHaveAttribute('enctype', 'multipart/form-data');
    expect(form?.querySelector('[name="form-name"]')).toHaveValue('order');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Order />);
    await expectNoA11yViolations(container);
  });
});
