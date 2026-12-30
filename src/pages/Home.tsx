import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import landing from '../assets/landing.webp';
import styles from './Home.module.css';

export function Home() {
  useSeo({
    noindex: !siteRoutes.home.indexable,
    title: 'Custom Kangaroo Leather Soccer Balls in Perth, WA',
    description:
      'Custom, hand-stitched kangaroo leather soccer balls, made to order by Emily in Perth, Western Australia. Considered design, built to last.',
  });

  return (
    <>
      <section className={styles.hero}>
        <img
          className={styles.heroImage}
          src={landing}
          alt="A collection of hand-stitched leather soccer balls with colourful panels and detailed patterns."
          width={6000}
          height={3376}
          fetchPriority="high"
        />
        <div className={styles.heroContent}>
          <h1>Handmade soccer balls, built to last.</h1>
          <p>
            HessellMakes is Emily’s small workshop in Perth, Western Australia.
            She makes custom, hand-stitched kangaroo leather soccer balls, each
            one a considered, one-of-a-kind piece.
          </p>
          <div className={styles.ctaGroup}>
            <Link
              className={clsx(styles.cta, styles.ctaPrimary)}
              to="portfolio"
            >
              Explore the work
            </Link>
            <Link className={clsx(styles.cta, styles.ctaSecondary)} to="shop">
              Visit the shop
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
