import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { siteRoutes } from '../siteRoutes';
import styles from './OrderForm.module.css';

// Netlify Forms accepts only 1 file for each field.
// Keep the field names the same as in the hidden form in index.html.
const ATTACHMENT_NUMBERS = [1, 2, 3];
// Netlify rejects a request of more than 8 MB.
// The lower limit leaves space for the other fields.
const MAX_TOTAL_MB = 7;

function checkFileSize(event: FormEvent<HTMLFieldSetElement>) {
  const inputs = [...event.currentTarget.querySelectorAll('input')];
  const totalBytes = inputs
    .flatMap((input) => [...(input.files ?? [])])
    .reduce((total, file) => total + file.size, 0);
  inputs.forEach((input) => input.setCustomValidity(''));
  if (totalBytes <= MAX_TOTAL_MB * 1024 * 1024) return;
  const changed = event.target as HTMLInputElement;
  changed.setCustomValidity(
    `These files are more than ${MAX_TOTAL_MB} MB in total. Please choose a smaller file, or remove one.`,
  );
  changed.reportValidity();
}

export function OrderForm() {
  return (
    <form
      className={styles.form}
      name="order"
      method="POST"
      data-netlify="true"
      encType="multipart/form-data"
    >
      <input type="hidden" name="form-name" value="order" />

      <div className={styles.field}>
        <label htmlFor="order-name">Your name</label>
        <input
          id="order-name"
          name="name"
          type="text"
          autoComplete="name"
          required
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="order-email">Email address</label>
        <input
          id="order-email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="order-location">Your location</label>
        <input
          id="order-location"
          name="location"
          type="text"
          autoComplete="address-level2"
          placeholder="For example, Perth, Australia"
          required
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="order-description">Describe the ball you want</label>
        <textarea
          id="order-description"
          name="description"
          rows={6}
          placeholder="Tell me about the colours, design, size, or story behind your idea."
          required
        />
      </div>

      <fieldset className={styles.attachments} onChange={checkFileSize}>
        <legend>
          Drawings or reference images <span>(optional)</span>
        </legend>
        {ATTACHMENT_NUMBERS.map((number) => (
          <input
            key={number}
            name={`attachment-${number}`}
            type="file"
            aria-label={`File ${number}`}
            aria-describedby="order-attachments-help"
            accept="image/*,.pdf"
          />
        ))}
        <p id="order-attachments-help" className={styles.helpText}>
          Add up to 3 images or PDF drawings that show your idea, up to{' '}
          {MAX_TOTAL_MB} MB in total.
        </p>
      </fieldset>

      <p className={styles.helpText}>
        Read how we use your details on our{' '}
        <Link to={`../${siteRoutes.privacy.path}`}>Privacy page</Link>.
      </p>

      <button className={styles.submit} type="submit">
        Send enquiry
      </button>
    </form>
  );
}
