import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import indexHtml from '../../index.html?raw';
import { expectNoA11yViolations } from '../testUtils/a11y';
import { OrderForm } from './OrderForm';

function fieldsOf(form: HTMLFormElement | null) {
  return [...(form?.elements ?? [])]
    .filter((element) => element.hasAttribute('name'))
    .map((element) => [
      element.getAttribute('name'),
      element.getAttribute('type'),
    ]);
}

function chooseFile(label: string, megabytes: number) {
  const files = new DataTransfer();
  files.items.add(
    new File([new Uint8Array(megabytes * 1024 * 1024)], 'idea.png'),
  );
  const input = screen.getByLabelText<HTMLInputElement>(label);
  input.files = files.files;
  fireEvent.change(input);
  return input;
}

describe('OrderForm', () => {
  it('has the same fields as the form that Netlify detects', () => {
    const { container } = render(<OrderForm />, { wrapper: MemoryRouter });
    const detected = new DOMParser()
      .parseFromString(indexHtml, 'text/html')
      .querySelector<HTMLFormElement>('form[name="order"][data-netlify]');
    const fields = fieldsOf(container.querySelector('form'));
    expect(fields).toHaveLength(8);
    expect(fieldsOf(detected)).toEqual(fields);
  });

  it('takes one file in each file field', () => {
    render(<OrderForm />, { wrapper: MemoryRouter });
    for (const label of ['File 1', 'File 2', 'File 3']) {
      expect(screen.getByLabelText(label)).not.toHaveAttribute('multiple');
    }
  });

  it('rejects files that are too large in total', async () => {
    const { container } = render(<OrderForm />, { wrapper: MemoryRouter });
    const first = chooseFile('File 1', 4);
    expect(first).toBeValid();
    const second = chooseFile('File 2', 4);
    expect(second).toBeInvalid();
    expect(second.validationMessage).toMatch(/more than 7 MB in total/);
    await expectNoA11yViolations(container);
    chooseFile('File 1', 1);
    expect(second).toBeValid();
  });
});
