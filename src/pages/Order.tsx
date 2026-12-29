import { OrderForm } from '../components/OrderForm';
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

      <OrderForm />
    </section>
  );
}
