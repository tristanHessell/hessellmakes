# Shop Integration Alternatives

## Goal and Constraints

Sell pre-made balls through the existing React and Vite website.
Do not operate a separate application server or database.
The site has Netlify Functions in `netlify/functions/` under `/api/`.
Alternatives 1-3 do not need them.
Alternatives 4 and 5 (Stripe and Square) need a small set of functions for checkout creation and webhooks.
Use a service for checkout, payment validation, stock enforcement, and order records.
Keep customisation outside this release.
This document compares alternatives; it does not authorise a subscription or implementation.
The user selected Square on 19 December 2026.
This document keeps the earlier comparison for reference.

Prices for alternatives 1-3 were checked on 14 October 2026.
Square prices were checked on 19 December 2026.
Stripe prices use the 14 October 2026 figures.
Assume an Australian merchant who sells in AUD.
Recheck the account's offer before purchase.
The comparison excludes introductory discounts.

## Recommendation

Choose Shopify Basic if control over the React shop interface is the priority.
Use its public Storefront API with Shopify checkout.
This approach supports the existing React design.

Choose Ecwid Venture if a quick launch and less frontend maintenance are the priorities.
Embed its catalogue, cart, and checkout rather than build equivalent controls.
Accept the limits of an embedded interface.

Choose Snipcart if low initial subscription costs and the existing product-card layout are the priorities.
Accept code-based catalogue maintenance and a commission that increases with revenue.
It is the weakest fit for frequent one-off stock changes without backend access.

Choose Stripe if the lowest fees and the best hosted checkout are the priorities.
Accept 2-3 extra development days for Netlify Functions and a sold-item store.

Choose Square if sales at markets or stalls are also planned.
One catalogue and stock count can then serve in-person and online sales.
Accept a higher online processing fee.

These recommendations are engineering judgements, not provider guarantees.
Select one provider.
Do not build a multi-provider abstraction before making that decision.

## Cost Comparison

| Alternative   | Account cost                                                            | Platform fee on sales                                                                                                  | Payment processing                                                                                                 |
| ------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Shopify Basic | AUD 56/month; AUD 42/month equivalent with annual billing, AUD 504/year | No extra third-party transaction fee with Shopify Payments; Basic lists 2% when a third-party payment provider applies | Shopify Payments: standard online cards 1.7% + AUD 0.30; Amex 2.9% + AUD 0.30; international cards 3.5% + AUD 0.30 |
| Ecwid Venture | AUD 49/month; AUD 40/month equivalent with annual billing, AUD 480/year | Ecwid charges 0%                                                                                                       | Example: Stripe Australia charges 1.65% + AUD 0.30 for domestic cards; 3.5% + AUD 0.30 for international cards     |
| Snipcart      | Minimum USD 20/month for live use                                       | 2% of monthly sales replaces the minimum above USD 1,000/month; do not add both                                        | Stripe fees apply separately, at the rates above                                                                   |
| Stripe        | None                                                                    | None                                                                                                                   | 1.65% + AUD 0.30 for domestic cards; 3.5% + AUD 0.30 for international cards                                       |
| Square        | None on the free plan                                                   | None                                                                                                                   | 2.2% for online payments and Payment Links; extra 1.5% for cards issued outside Australia; in-person taps 1.9%     |

Sources: [Shopify Australian pricing](https://www.shopify.com/au/pricing), [Ecwid AUD subscription prices](https://support.ecwid.com/hc/en-us/articles/25122701806108-Changes-to-the-Ecwid-plan-pricing-after-March-2-2026), [Ecwid transaction fees](https://www.ecwid.com/pricing), [Snipcart pricing](https://snipcart.com/pricing), [Stripe Australian pricing](https://stripe.com/au/pricing), [Square Australian fees](https://squareup.com/au/en/payments/our-fees), and [Square fee help article](https://squareup.com/help/au/en/article/5068-what-are-square-s-fees).

Ecwid Starter is not the baseline because product inventory tracking starts with Venture.
Venture supports 100 products.
Separate stock tracking for product variations requires Business.
Use one listing for each unique finished ball.
See [Ecwid's feature comparison](https://support.ecwid.com/hc/en-us/articles/207100729-Ecwid-plans-and-features).

Shopify Starter is not the budget for the proposed custom Storefront API integration.
Confirm its current eligibility, channels, and fees separately if a reduced Buy Button launch is preferred.
Do not assume Basic features apply to Starter.

### Worked Monthly Examples

These are calculations, not quotes.
Assume domestic card payments, AUD 250 per order, and monthly subscription billing.
Assume USD 1 = AUD 1.50 only to illustrate Snipcart's minimum.
This is not a current exchange-rate claim.
The actual conversion and card issuer fees can differ.
Ignore taxes on subscriptions, refunds, postage, optional apps, and currency conversion in this illustration.

Let R be the total processed payment amount in AUD.
Let N be the number of successful payments.
Shipping and tax collected at checkout can increase R.

- Shopify: `56 + 0.017 * R + 0.30 * N`.
- Ecwid with Stripe: `49 + 0.0165 * R + 0.30 * N`.
- Snipcart with Stripe: approximately `max(30, 0.02 * R) + 0.0165 * R + 0.30 * N`.
- Stripe direct: `0.0165 * R + 0.30 * N`.
- Square direct: `0.022 * R`.

| Monthly payment amount | Payments | Shopify Basic | Ecwid Venture + Stripe | Snipcart + Stripe | Stripe direct | Square direct |
| ---------------------- | -------- | ------------- | ---------------------- | ----------------- | ------------- | ------------- |
| AUD 0                  | 0        | AUD 56.00     | AUD 49.00              | AUD 30.00         | AUD 0.00      | AUD 0.00      |
| AUD 500                | 2        | AUD 65.10     | AUD 57.85              | AUD 38.85         | AUD 8.85      | AUD 11.00     |
| AUD 2,000              | 8        | AUD 92.40     | AUD 84.40              | AUD 75.40         | AUD 35.40     | AUD 44.00     |
| AUD 10,000             | 40       | AUD 238.00    | AUD 226.00             | AUD 377.00        | AUD 177.00    | AUD 220.00    |

Stripe direct and Square direct exclude development time and the cost of order administration.
At AUD 250 per order, Square costs about AUD 1.08 more per order than Stripe.

Annual billing reduces the illustrated Shopify cost by AUD 14/month and the Ecwid cost by AUD 9/month.
It requires the annual commitment shown above.
Under these assumptions, Ecwid becomes cheaper than Snipcart above approximately AUD 2,450/month.
Do not treat this threshold as a forecast.

### Other Costs and Maintenance

Keep the existing static hosting and domain registration.
No alternative requires a new application server.
Existing hosting limits and charges still apply.
Postage, packaging, optional carrier integrations, accounting apps, and paid marketing services remain separate costs.
Do not assume subscription prices include Australian tax.
Check the invoice and account tax treatment.
Stripe states that its listed card fees include GST.
It adds 2% when currency conversion is required.
See [Stripe pricing](https://stripe.com/au/pricing).

Confirm dispute fees, refund fee treatment, and payment-method fees with the chosen processor.
Do not assume the original processing fee returns after a refund.
Confirm Snipcart's fee base and treatment of shipping, tax, and refunds before using the formula for accounting.
Budget separately for international payments and buy-now-pay-later methods.

Development time is a one-off cost.
Recurring maintenance includes dependency updates, API compatibility, checkout tests, and catalogue administration.
The estimates below are working estimates, not quotations.
They assume one developer, an existing catalogue, and no custom order workflow.
Account verification, photographs, and policy writing are additional work.

## Alternative 1: Shopify Basic

### Shopify Interface

Keep the existing React product grid and product details.
Add prices, stock states, and an accessible cart.
The browser queries Shopify through the public Storefront API.
Cart mutations return a checkout URL.
Redirect the customer to Shopify checkout.
Manage products, refunds, orders, and fulfilment in Shopify admin.

Use only the public Storefront token in browser configuration.
Do not expose an Admin API token or a private Storefront token.
Create the public token through the Headless sales channel.
No server proxy is required for this flow.
See [Shopify's headless credentials](https://shopify.dev/docs/storefronts/headless/overview) and [Storefront API authentication](https://shopify.dev/docs/api/storefront/latest).

### Shopify Implementation

1. Create the store and configure AUD, payments, shipping, and policies.
2. Add finished-ball listings with confirmed prices and inventory.
3. Publish the listings to the Headless channel.
4. Add `src/lib/shopify.ts` for catalogue queries and cart mutations.
5. Add `src/components/ShopCart.tsx` and focused browser tests.
6. Update `src/pages/Shop.tsx` to use commercial data instead of gallery data.
7. Restore carts after refresh and handle expired carts.
8. Send customers to a fresh Shopify checkout URL.

Estimate 5-8 development days for a custom catalogue and cart.
A Buy Button release can reduce the frontend work to approximately 2-3 days.
It gives less control over the interface.
See [Shopify Buy Button](https://help.shopify.com/en/manual/online-sales-channels/buy-button).

Catalogue edits do not need a site deployment.
API version upgrades and custom cart behaviour require ongoing frontend maintenance.
Keep account login and automated order administration outside the initial release.

## Alternative 2: Ecwid Venture

### Ecwid Interface

Keep the shared site header, footer, and Shop introduction.
Mount Ecwid's product browser inside the Shop page.
Let the embedded interface handle product details, cart, and checkout.
Connect Stripe through Ecwid admin.
Manage stock and orders through Ecwid admin.

Use the public store ID and Ecwid's embed script.
Do not put a private REST API token in the browser.
Do not build a custom REST integration for the first release.
See [Ecwid's embed configuration](https://docs.ecwid.com/storefronts/store-configuration-settings/overview).

### Ecwid Implementation

1. Create the Ecwid account and select Venture.
2. Configure listings, payment processing, shipping, stock limits, and policies.
3. Add `src/components/EcwidStore.tsx` to load the embed once.
4. Handle loading failures and provide a direct hosted-store link.
5. Test route changes and remounts to prevent duplicate store instances.
6. Apply supported styling for light mode, dark mode, and narrow screens.
7. Keep the existing hidden preview code until the replacement is approved.

Estimate 2-4 development days.
Catalogue edits do not need a site deployment.
The trade-off is less control over layout, navigation, and embedded checkout.
Test browser back navigation and the interaction with React Router.
Do not assume that provider styling exactly matches the website.

## Alternative 3: Snipcart

### Snipcart Interface

Keep React product cards and add Snipcart purchase attributes.
Load Snipcart's cart and checkout interface.
Connect Stripe through Snipcart's dashboard.
Use Snipcart's dashboard for orders and managed stock.
Only the public Snipcart key belongs in browser configuration.
See [Snipcart installation](https://docs.snipcart.com/v3/setup/installation).

Snipcart validates prices by fetching the product URL from its servers.
React-only product markup is not a suitable static validation source.
Publish a JSON catalogue with the required product IDs and prices.
Set each purchase button's `data-item-url` to that JSON resource.
This is a static asset, not a custom backend.
See [Snipcart order validation](https://docs.snipcart.com/v3/setup/order-validation).

### Snipcart Implementation

1. Create Snipcart and Stripe accounts.
2. Add `src/data/shopProducts.json` with confirmed commercial product data.
3. Use the same file for the React catalogue and a generated static validation asset.
4. Extend `vite.config.ts` to emit `dist/shop-products.json`.
5. Verify that the host serves it as JSON, not the SPA fallback HTML.
6. Allow the staging and production domains in Snipcart.
7. Add `src/components/SnipcartStore.tsx` for the script and cart mount.
8. Fetch the JSON through the dashboard to initialise products before launch.
9. Set managed stock to one for unique balls and block out-of-stock purchases.
10. Confirm that dashboard stock remains authoritative; do not publish a stale stock count in the validation JSON.
11. Test price tampering, simultaneous checkout, and failure to fetch the validation asset.

The private Products API requires a secret key.
Do not use it from the browser to obtain live inventory.
Without a backend, sold-out labels can need manual catalogue edits and redeployment.
Checkout must still enforce managed stock.
See [Snipcart's Products API](https://docs.snipcart.com/v3/api-reference/products).

Estimate 3-5 development days.
Prices and catalogue content need code changes and a deployment unless a hosted content service is added later.
That service would introduce another account, integration, and possible cost.
Keep it outside the initial comparison.

## Alternative 4: Stripe Direct

### Stripe Interface

Keep the existing React product grid and product details.
A buy button calls a Netlify Function at `/api/checkout`.
The function creates a Stripe Checkout Session from server-side prices.
Redirect the customer to Stripe's hosted checkout page.
A second function at `/api/stripe-webhook` receives the `checkout.session.completed` event.
Manage payments and refunds in the Stripe dashboard.

Keep the Stripe secret key and webhook signing secret in Netlify environment variables only.
Do not send prices from the browser to the checkout function.
Verify the signature of each webhook request.
See [Stripe Checkout](https://docs.stripe.com/payments/checkout) and [Stripe webhooks](https://docs.stripe.com/webhooks).

Stripe does not track stock.
Each ball is unique, so the site must prevent two sales of the same ball.
Store the sold state, for example in Netlify Blobs.
Reserve the ball when the checkout function creates a session.
Set a short session expiry and release the reservation on `checkout.session.expired`.
Mark the ball sold from the webhook.

A manual release without functions is possible with Stripe Payment Links.
Create one link for each ball.
Deactivate the link by hand after each sale.
Accept the oversell risk in this approach.

### Stripe Pros and Cons

Pros:

- Stripe has the lowest processing fees in this comparison and no monthly fee.
- The hosted checkout is accessible and supports wallets, Link, and buy-now-pay-later methods.
- Card details never reach site code.
- The TypeScript SDK and documentation are the strongest in this comparison.
- The site keeps full control of the React shop interface.

Cons:

- The site must implement stock reservation and sold-out state.
- Stripe has no order fulfilment dashboard.
  Shipping status and packing records stay outside Stripe.
- The backend must handle webhook retries, signature checks, and tests.
- Catalogue data lives in code or the Stripe dashboard, not a store admin.

### Stripe Implementation

1. Create and verify the Stripe account; configure AUD, payouts, and policies.
2. Create one product and price for each ball, or keep prices in server-side code.
3. Add `netlify/functions/checkout.ts` and `netlify/functions/stripe-webhook.ts`.
4. Add a sold-item store and expose sold state to the React grid.
5. Collect the shipping address and shipping rate in Checkout.
6. Add success and cancel pages; treat the success redirect as navigation only.
7. Test with Stripe test mode and the Stripe CLI webhook forwarder.

Estimate 4-6 development days.
Catalogue edits need a deployment if prices live in code.

## Alternative 5: Square Direct

### Square Interface

Keep the existing React product grid and product details.
A buy button calls a Netlify Function at `/api/checkout`.
The function uses the Square Checkout API to create a payment link for a catalogue item.
Redirect the customer to Square's hosted checkout page.
Manage catalogue, stock, orders, and refunds in the Square Dashboard.

Square's catalogue and inventory APIs track a stock count for each item.
Set each unique ball to a stock count of one.
The function checks the count before it creates a link.
A webhook function can update the sold state after a payment.
Keep the Square access token in Netlify environment variables only.
See [Square Checkout API](https://developer.squareup.com/docs/checkout-api) and [Square Inventory API](https://developer.squareup.com/docs/inventory-api/what-it-does).

A manual release without functions is possible with Square Payment Links or Square Online.
Square Online is a separate hosted store.
It does not use the React shop interface.

### Square Pros and Cons

Pros:

- Square has no monthly fee on the free plan.
- Inventory tracking is built in, so stock rules need less custom code.
- The Square Dashboard and mobile app give order and fulfilment records.
- One catalogue and stock count can serve market stalls and the website.
  This is the strongest reason to choose Square.

Cons:

- Online payments cost 2.2%, against 1.65% + AUD 0.30 for Stripe.
  International cards add 1.5%.
- The developer tools and documentation are weaker than Stripe's.
- The hosted checkout has fewer payment methods and less branding control.
- The Web Payments SDK puts card fields in site code.
  That option needs more interface and accessibility tests.
- A custom React shop still needs Netlify Functions for the access token.

### Square Implementation

1. Create and verify the Square account; configure AUD, payouts, and policies.
2. Add each ball to the Square catalogue with a stock count of one.
3. Add `netlify/functions/checkout.ts` to check stock and create a payment link.
4. Add `netlify/functions/square-webhook.ts` to record payments and sold state.
5. Fetch the catalogue and stock state for the React grid through a function.
6. Configure shipping and pickup options in Square.
7. Test with the Square sandbox, including two buyers of the same ball.

Estimate 3-5 development days.
Catalogue edits do not need a site deployment if the grid reads the Square catalogue.

## Common Risks and Launch Gates

Do not use gallery photographs as proof of current stock.
Confirm the real price, photographs, dimensions, and packed weight for each listing.
Disable overselling and pre-orders for unique finished balls.
Do not list the same one-off ball on Etsy and the new shop without a stock process.
For launch, allocate separate stock or remove the Etsy listing.
Automatic cross-channel stock synchronisation can require paid apps.

Choose simple shipping zones and fixed or weight-based rates first.
Verify the actual service's Australian shipping support before subscribing.
Treat a payment redirect as navigation, not proof of a paid order.
Use the provider's confirmed order records for fulfilment.
Leave receipts and transactional emails to the provider.
Do not send card details through site code.

The repository currently uses `https://www.hessellmakes.com` as its production origin.
Other planning documents mention `https://www.hessellmakes.com.au`.
Confirm the canonical domain before configuring allowed domains, checkout links, or redirects.

## Implementation Checklist After Selection

- [ ] **SHOP: Integrate the selected service**
  - **Description:** Enable sales of pre-made balls through provider-managed checkout.
  - **Scope:**
    - **In scope:** `@src/pages/Shop.tsx`, its styles and tests, one provider integration, configuration, and launch documentation.
    - **Out of scope:** Custom orders, user-owned servers, database administration, functions beyond the selected provider's needs, private browser credentials, and automated marketplace synchronisation.
  - **Implementation Tasks:**
    - [ ] **Decide:** Confirm provider, billing term, expected revenue, order value, and catalogue size.
    - [ ] **Confirm:** Check Australian account eligibility, current fees, stock rules, shipping support, and payout timing.
    - [ ] **Document:** Record the approved provider and implementation scope in this plan.
    - [ ] **Investigate:** Review the hidden collection in `@src/pages/Shop.tsx` and the portfolio data in `@src/data/soccerBalls.ts`.
    - [ ] **Configure:** Create the account manually; complete payment verification and customer policies.
    - [ ] **Implement:** Add only the selected provider's frontend code and tests.
    - [ ] **Document:** Add public configuration to `.env.example` and `@README.md`; state that Vite variables are visible to visitors.
    - [ ] **Test:** Cover loading, empty stock, sold-out items, retries, quantity limits, cart restoration, and checkout cancellation.
    - [ ] **Test:** Check desktop, mobile, both themes, keyboard operation, and accessibility for each interactive state.
    - [ ] **Verify:** Complete a test payment, a refund, an inventory decrease, an email receipt, and a fulfilment record.
    - [ ] **Verify:** Test two customers who attempt to purchase the same final item.
    - [ ] **Verify:** Confirm prices cannot change through browser tampering.
    - [ ] **Launch:** Replace preview data, reveal the collection, and enable buying only after the checks pass.
    - [ ] **Launch:** Set `@src/siteRoutes.ts` Shop indexing to true after launch approval; confirm the generated sitemap.
    - [ ] **Verify:** Run `npm run validate` before release.

The sitemap changes remain uncommitted at the time of this plan.
Do not include them in a plan-only commit without approval.
No shop account, subscription, or purchase was created for this research.
