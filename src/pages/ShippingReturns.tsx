import { contactEmail } from '../contact';
import { useSeo } from '../hooks/useSeo';
import { siteRoutes } from '../siteRoutes';
import styles from './Policy.module.css';

export function ShippingReturns() {
  useSeo({
    noindex: !siteRoutes.shippingReturns.indexable,
    title: 'Shipping and returns',
    description:
      'How HessellMakes ships handmade soccer balls from Perth, and how to return a ball or get a refund.',
  });

  return (
    <article className={styles.page}>
      <h1>Shipping and returns</h1>

      <h2>Shipping</h2>
      <p>
        We post our balls from Perth, Western Australia, to addresses in
        Australia and overseas.
      </p>

      <h3>What it costs</h3>
      <p>
        We calculate shipping from Australia Post prices. The cost depends on
        the balls you order and the country we’re sending them to. Choose your
        country in the cart to see the shipping cost before you pay. If
        Australia Post doesn’t deliver to your country, you won’t be able to
        check out.
      </p>
      <p>All prices are in Australian dollars.</p>
      <p>
        Please choose the right delivery country in your cart. If your address
        doesn’t match the country you chose, we’ll contact you before posting.
        You can pay the difference, or cancel for a refund.
      </p>

      <h3>When it arrives</h3>
      <p>Once we’ve posted your order, delivery usually takes:</p>
      <ul>
        <li>
          <strong>Within Australia:</strong> 2 to 8 business days
        </li>
        <li>
          <strong>International:</strong> 2 to 4 weeks
        </li>
      </ul>
      <p>
        We’ll track every parcel and email you the tracking number when your
        order ships. If your order is late or hasn’t arrived, contact us and
        we’ll help. If we can’t deliver it, we’ll replace it or refund you in
        full, including shipping.
      </p>

      <h3>Customs and import taxes</h3>
      <p>
        International orders may include import duties, taxes or customs fees.
        For US orders, your cart shows the duty before you pay. You’re
        responsible for any import charges that aren’t shown in your cart.
      </p>

      <h2>Returns and refunds</h2>

      <h3>Change of mind</h3>
      <p>
        You can return a ball from our online shop if you change your mind.
        Contact us within 14 days of delivery. The ball must be unused and in
        the condition you received it.
      </p>
      <ol>
        <li>
          Contact us at <a href={`mailto:${contactEmail}`}>{contactEmail}</a>{' '}
          with your name and order details.
        </li>
        <li>We’ll send you the return address.</li>
        <li>
          Post the ball within 14 days of contacting us. You pay the return
          postage. We recommend tracking.
        </li>
        <li>
          We’ll refund the price of the ball to your original payment method
          within 5 business days of receiving it. The original shipping fee and
          any US duty aren’t refunded for a change of mind.
        </li>
      </ol>
      <p>
        Custom balls are made for you, so we don’t accept change-of-mind returns
        on them.
      </p>

      <h3>Faulty, damaged or wrong balls</h3>
      <p>
        The change-of-mind conditions above don’t apply if your ball is faulty,
        arrives damaged, or doesn’t match its description. This includes custom
        balls and balls you’ve used.
      </p>
      <p>
        Contact us as soon as you can, with a photo if possible. We’ll cover
        reasonable return postage.
      </p>
      <ul>
        <li>
          <strong>For a major problem,</strong> you can choose a replacement or
          a full refund, including the original shipping and any US duty you
          paid us. If the ball is one of a kind, we may not be able to replace
          it with the same design.
        </li>
        <li>
          <strong>For a minor problem,</strong> we’ll repair the ball free of
          charge within a reasonable time, or offer a replacement or refund.
        </li>
      </ul>

      <h3>Your rights</h3>
      <p>
        Our goods come with guarantees that cannot be excluded under the
        Australian Consumer Law. Nothing in this policy limits those rights.
      </p>
    </article>
  );
}
