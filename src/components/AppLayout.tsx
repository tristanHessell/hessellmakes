// Shared page chrome (header, nav, footer) rendered around every route via
// React Router's <Outlet />.
import { useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Logo } from './Logo';
import { CartLink } from './CartLink';
import { NavMenu } from './NavMenu';
import { Footer } from './Footer';
import styles from './AppLayout.module.css';

export function AppLayout() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  // Start each new page at the top, for example after a footer link.
  // The browser restores the scroll position for a back or forward step.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return (
    <div className={styles.page}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>

      <header className={styles.header}>
        <Link to="." className={styles.brand}>
          <Logo size={32} decorative className={styles.logo} />
          <span className={styles.wordmark}>
            <strong>HESSELL</strong>MAKES
          </span>
        </Link>
        <div className={styles.actions}>
          <CartLink />
          <NavMenu />
        </div>
      </header>

      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
