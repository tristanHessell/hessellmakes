import { Link } from 'react-router-dom';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import styles from './Order.module.css';

export function Order() {
  useSeo({
    noindex: !siteRoutes.order.indexable,
    title: 'Order a custom ball',
    description:
      'Share your idea for a custom hand-stitched soccer ball. Include reference images or drawings.',
  });

  return (
    <section className={styles.page}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}>Custom commissions</p>
        <h1>Order a custom ball</h1>
        <p>
          Tell me what you have in mind. Share any colours, details, or
          references that could help bring your ball to life.
        </p>
      </div>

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

        <div className={styles.field}>
          <label htmlFor="order-attachments">
            Drawings or reference images <span>(optional)</span>
          </label>
          <input
            id="order-attachments"
            name="attachments"
            type="file"
            accept="image/*,.pdf"
            multiple
          />
          <p className={styles.helpText}>
            Add images or PDF drawings that show your idea.
          </p>
        </div>

        <p className={styles.helpText}>
          Read how we use your details on our{' '}
          <Link to={`../${siteRoutes.privacy.path}`}>Privacy page</Link>.
        </p>

        <button className={styles.submit} type="submit">
          Send enquiry
        </button>
      </form>
    </section>
  );
}
