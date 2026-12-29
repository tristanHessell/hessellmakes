import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Order } from './Order';
import { expectNoA11yViolations } from '../testUtils/a11y';

describe('Order', () => {
  it('renders the enquiry fields and optional file uploads', () => {
    render(<Order />, { wrapper: MemoryRouter });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Order a custom ball' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Your name')).toBeRequired();
    expect(screen.getByLabelText('Email address')).toHaveAttribute(
      'type',
      'email',
    );
    const location = screen.getByLabelText('Your location');
    expect(location).toHaveAttribute('type', 'text');
    expect(location).toHaveAttribute('name', 'location');
    expect(location).toBeRequired();
    expect(screen.getByLabelText('Describe the ball you want')).toBeRequired();
    expect(
      screen.getByRole('group', {
        name: 'Drawings or reference images (optional)',
      }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Send enquiry' })).toBeVisible();
  });

  it('submits to Netlify with the matching form name', () => {
    render(<Order />, { wrapper: MemoryRouter });

    const form = screen.getByRole('button', {
      name: 'Send enquiry',
    }).parentElement;
    expect(form).toHaveAttribute('name', 'order');
    expect(form).toHaveAttribute('method', 'POST');
    expect(form).toHaveAttribute('data-netlify', 'true');
    expect(form).toHaveAttribute('enctype', 'multipart/form-data');
    expect(form?.querySelector('[name="form-name"]')).toHaveValue('order');
  });

  it('links to the privacy page', () => {
    render(<Order />, { wrapper: MemoryRouter });

    expect(screen.getByRole('link', { name: 'Privacy page' })).toHaveAttribute(
      'href',
      '/privacy',
    );
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Order />, { wrapper: MemoryRouter });
    await expectNoA11yViolations(container);
  });
});
