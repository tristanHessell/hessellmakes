import { ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../cart/CartContext';
import { siteRoutes } from '../siteRoutes';
import styles from './CartLink.module.css';

// Show the link only when the cart has an item.
// Thus the header does not advertise the shop before its launch.
export function CartLink() {
  const count = useCart().variationIds.length;
  if (count === 0) return null;
  return (
    <Link
      to={siteRoutes.cart.path}
      className={styles.link}
      aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}
    >
      <ShoppingCart size={20} aria-hidden="true" />
      <span aria-hidden="true">{count}</span>
    </Link>
  );
}
