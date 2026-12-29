import { Link } from 'react-router-dom';
import { siteRoutes } from '../siteRoutes';
import { SocialLinks } from './SocialLinks';
import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <SocialLinks />
      <ul className={styles.links}>
        <li>
          <Link to={siteRoutes.shippingReturns.path}>Shipping and returns</Link>
        </li>
        <li>
          <Link to={siteRoutes.privacy.path}>Privacy</Link>
        </li>
      </ul>
      <p>
        &copy; {new Date().getFullYear()} HessellMakes. All rights reserved.
      </p>
      <p className={styles.credit}>Made with ❤️ by my favourite brother</p>
    </footer>
  );
}
