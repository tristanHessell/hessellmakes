import { contactEmail } from '../contact';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import styles from './Policy.module.css';

export function Privacy() {
  useSeo({
    noindex: !siteRoutes.privacy.indexable,
    title: 'Privacy',
    description:
      'What personal information HessellMakes collects, how we use it, and how to contact us about it.',
  });

  return (
    <article className={styles.page}>
      <h1>Privacy</h1>
      <p>
        HessellMakes (ABN 93 980 044 088) is based in Perth, Western Australia.
        This page explains what personal information we collect and how we use
        it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>When you buy a ball:</strong> your name, contact details,
          delivery address and order details. You enter these on Square’s
          checkout page. If you order a custom ball, you enter your
          customisation details on our website, and we send them to Square with
          your order.
        </li>
        <li>
          <strong>When you ask for a custom ball:</strong> your name, email
          address, location, description, and any images or PDFs you attach.
        </li>
        <li>
          <strong>When you contact us:</strong> your message and contact
          details.
        </li>
      </ul>
      <p>
        Square processes your payment. Our website never receives or stores your
        card details.
      </p>

      <h2>How we use it</h2>
      <p>
        We use your information to process and post orders, reply to you, make
        custom balls, handle returns, and keep the records the law requires. We
        don’t sell it. We won’t send you marketing unless you agree.
      </p>

      <h2>Who we share it with</h2>
      <ul>
        <li>
          <strong>Square</strong> runs our checkout, payments and receipts. See{' '}
          <a href="https://squareup.com/au/en/legal/general/buyer-privacy">
            Square’s buyer privacy notice
          </a>
          .
        </li>
        <li>
          <strong>Netlify</strong> hosts our website and receives custom ball
          enquiries.
        </li>
        <li>
          <strong>Postal and courier services</strong> receive the details they
          need to deliver your order.
        </li>
        <li>
          <strong>Zonos</strong> processes the import duty on US orders. It
          receives the delivery and order details it needs to do this. See{' '}
          <a href="https://zonos.com/docs/legal/zonos-privacy-policy">
            Zonos’s privacy policy
          </a>
          .
        </li>
      </ul>
      <p>
        We may also share information when the law requires it. Square, Netlify
        and Zonos may store or process information outside Australia, including
        in the United States.
      </p>

      <h2>What your browser stores</h2>
      <p>
        Our site saves your cart and your light or dark theme choice in your
        browser. You can remove them by clearing your browser’s site data. We
        don’t use analytics or advertising trackers.
      </p>
      <p>
        Some portfolio items show an Instagram video when you open them.
        Instagram may then collect information about your visit and use cookies.
        Links to Square, Etsy, Instagram and TikTok lead to sites with their own
        privacy policies.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep order records for 5 years. We delete enquiries that don’t become
        orders after 12 months.
      </p>

      <h2>Your choices</h2>
      <p>
        Contact us at <a href={`mailto:${contactEmail}`}>{contactEmail}</a> to
        see, correct or delete your information, or to make a privacy complaint.
        We may need to keep some order records by law. We’ll reply within 30
        days. If you’re not satisfied, you can contact the{' '}
        <a href="https://www.oaic.gov.au">
          Office of the Australian Information Commissioner
        </a>
        .
      </p>

      <p className={styles.updated}>Last updated: 29 December 2026</p>
    </article>
  );
}
