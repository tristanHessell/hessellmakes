# HessellMakes Website

<img src="public/favicon.svg" alt="HessellMakes logo" width="100" height="100" />

Visit [HessellMakes](https://hessellmakes.com.au).

HessellMakes makes custom, hand-stitched kangaroo leather soccer balls in Perth, Western Australia.
Emily is the maker behind the brand.

[![Netlify Status](https://api.netlify.com/api/v1/badges/d24a906a-cdd5-4b4a-b9b7-899eef1d9451/deploy-status)](https://app.netlify.com/projects/statuesque-smakager-0729f9/deploys)

## Project Overview

This is a React and TypeScript site for the HessellMakes brand, built with [Vite](https://vite.dev).
The site has 9 pages: Home, Portfolio, Shop, Cart, About, Design, Order, Shipping and returns, and Privacy.
The hamburger nav links to Home, Portfolio, Shop, Order, and About.
A visitor can reach Design only through the direct URL (see [Pages & navigation](#pages--navigation)).
The site runs locally with hot reload, and the build produces a static bundle for upload to any CDN.

Home sits at the site root.
Each other page uses a direct path, for example `/portfolio` or `/about`.

## Shop

The Shop page at `/shop` sells pre-made balls through [Square](https://developer.squareup.com).
The [shop alternatives plan](docs/shop-alternatives-plan.md) compares the providers that were considered.
The [image CDN plan](docs/image-cdn-plan.md) covers Netlify delivery and image formats for the web.
The custom ball section opens a dialog with the form from the `/order` page.

The Square catalogue is the source of products, prices, images, and stock.
The `/api/shop/products` function reads the catalogue and the stock counts.
The browser stores the variation IDs, the quantities, and the customisation text in the cart.
The cart page at `/cart` uses noindex, and the header links to it only when the cart has a ball.
The `/api/shop/checkout` function creates one Square payment link for all the balls in the cart.
The function first checks that Square has enough stock of each ball.
An order can hold 10 balls, and a buyer can order more than one of each variation.
Square takes the price from the catalogue, so the browser cannot change it.
The server adds a shipping fee to the payment link of each order that has a ball to post.
The [Australia Post PAC API](https://developers.auspost.com.au/apis/pac/reference) calculates the fee from the country that the buyer selects.
These rules apply:

- In Australia, each size 5 ball is one Parcel Post parcel, and one parcel holds up to 4 size 1 balls.
  The fee is the sum of the parcel prices.
- For other countries, the balls go into as few parcels as possible.
  Australia Post permits a length of 105 cm, a girth of 140 cm, and a weight of 20 kg for each parcel.
- For other countries, the fee uses the Standard service.
  A country without the Standard service uses Express, or Courier when it has no Express service.
- The buyer cannot check out when Australia Post does not deliver to the country, or when the API fails.

The checkout adds a US duty line when the buyer selects the United States or Puerto Rico.
The duty is 12.5% of the price of the balls, plus the Zonos fee of 10% of the duty.
The rates are in `src/utils/usDuty.ts`.
Update them when the USA changes the duty.
Zonos also charges a small fixed fee for each parcel, and the shop pays this fee.
The shop owner needs a Zonos Verified Account to pay the duty before Australia Post accepts a parcel.

The API gives retail prices, without a business discount.
The box size and the packed weight of each ball size are in `netlify/lib/auspost.ts`.
The Square API does not give the shipping weight field of an item, so the shop cannot use that field.
A domestic box with a cubic weight of more than 5 kg needs a code change, because its price changes with the distance.

Set the `Ball Size` custom attribute of each ball to `Size 1` or `Size 5` in Square.
To sell another size, add it to `BALL_SIZES` in `src/api/types.ts`, and then correct each type error.
Also add its Square name in `netlify/lib/shipping.ts`.
The shop shows a ball without a valid size, but a buyer cannot purchase it.
To sell a digital item, create it in Square with the digital item type.
You cannot change the type of an existing item.
A digital item does not need a `Ball Size`, and it adds no shipping and no US duty.
When a cart has only digital items, the checkout does not ask for a delivery address.
Turn on the `Custom` toggle attribute of a ball in Square to sell it as a custom ball.
The buyer must then write customisation details of up to 500 characters before they add the ball to the cart.
The checkout sends this text to Square as the note of the line item.
Custom balls with different text are separate lines in the cart and in the order.
The shop shows the HessellMakes logo for a ball without a photo.
The server asks Square to preselect the country of the buyer.
The buyer can change the country.
Square does not compare the delivery address with the shipping fee.
Compare the address with the country in the shipping fee name before you post a ball.

After payment, Square returns the buyer to `/shop?checkout=complete`.
When the API fails, the page links to the existing Etsy shop.

Set these environment variables in Netlify, or in a local `.env` file for `npm run dev:netlify`:

- `SQUARE_ACCESS_TOKEN`: the access token of the Square application.
- `SQUARE_LOCATION_ID`: the ID of the Square location that sells online.
- `SQUARE_ENVIRONMENT`: `sandbox` or `production`. The default is `sandbox`.
  The live site needs `production`, or a buyer sees test products and a test checkout.
- `AUSPOST_API_KEY`: the key for the Australia Post PAC API.

Square checkout does not hold stock while a buyer pays.
Thus 2 buyers can pay for the last ball at the same time.
The shop owner refunds one of the buyers manually.
A timed hold can remove this risk, but the user chose not to build it.
The hold needs storage for the holds, a scheduled function that deletes expired payment links, and a Square webhook.

Do not commit the access token or the API key.
In Netlify, give the Production context the production values.
Give the Deploy Previews context the sandbox values.

## Order requests

The `/order` page and the custom ball dialog on `/shop` collect custom ball enquiries.
Both use the form in `src/components/OrderForm.tsx`.
Netlify Forms receives submissions and up to 3 optional image or PDF attachments.
Netlify reads the fields from the hidden form in `index.html` during a deploy.
When you change a field in `OrderForm.tsx`, make the same change in `index.html`.
Netlify accepts 1 file for each field and 8 MB for each submission.

Netlify sends the enquiry emails, so the site needs no email code:

1. Open the project in Netlify, and go to **Forms**.
   Make sure that form detection is on and that the `order` form is in the list.
2. Go to **Submission notifications**, and select **Add notification**.
3. Select the email option, enter the recipient address, and select the `order` form.
4. Confirm the address from the email that Netlify sends to it.
5. Send a test enquiry with a file.

A reply to the notification goes to the buyer, because the form has a field with the name `email`.

## Requirements

- Node.js, version 18 or a later version.
  The file `.nvmrc` pins the exact version used by CI and by local development - see Install below.
- npm

## Install

If you use [nvm](https://github.com/nvm-sh/nvm), switch to the pinned Node version first:

```bash
nvm use
```

If you do not have that version yet, run `nvm install` first.
This command reads the file `.nvmrc`, so local development always matches the Node version GitHub Actions uses, set in [.github/workflows/validate.yml](.github/workflows/validate.yml).

Then install the dependencies:

```bash
npm install
```

## Run locally

```bash
npm run dev
```

This command starts a dev server, at `http://localhost:5173` by default, with hot module reload.

## Convert images

```bash
npm run images:webp
```

This command converts JPG, JPEG, and PNG files in `src/assets/` and `public/` to WebP at quality 82.
It keeps each source file by default.
Add `-- --delete-originals` to remove each source after its WebP file is ready.
Use `-- --quality=75` to set a different WebP quality from 1 to 100.

## Build for production

```bash
npm run build
```

This command type-checks the project, then builds a static bundle into `dist/`.
Each asset uses an absolute path, rooted at `/` - the setting `base: '/'` in `vite.config.ts`.
Because of this, the site must sit at the domain root; change the `base` setting if the site ever moves to a subfolder.

Before you deploy, preview the production build locally:

```bash
npm run preview
```

## Deploying to a CDN

Upload all the contents of `dist/` to your CDN or static host.
The site needs no server-side runtime - it is plain HTML, CSS, and JS.

The routing uses real URLs (see [Pages & navigation](#pages--navigation)).
Because of this, the host needs an SPA fallback rewrite rule: a rule that sends each unmatched path to `dist/index.html`.
For example, `/portfolio` and `/order` need this rule.
React Router then reads the real path and renders the correct page.
Most static hosts and CDNs support this kind of rule, often called a "rewrite all to index.html" rule or a "single-page app" rule.
The file `public/_redirects` already gives this rule for Netlify, and for Cloudflare Pages, which also reads this file format.
The build copies this file to `dist/_redirects` automatically.

## Tests

The tests use [Vitest](https://vitest.dev), in browser mode, with [React Testing Library](https://testing-library.com/react) - not Jest.
Each test runs inside a real headless Chromium instance, through Playwright, not inside a simulated DOM (jsdom).
Because of this, the test results show real browser behaviour.

Before your first test run, install the Chromium browser that Playwright needs:

```bash
npm run playwright:install
```

Then run the tests:

```bash
npm run test        # run once
npm run test:watch  # watch mode
```

Each test file sits next to the code it tests, with the name `*.test.tsx`.

## Linting, formatting & spellcheck

This project uses the standard, default config for each tool below, with little customisation:

| Tool                                                       | Config file                  | Checks                                                                                                                                                                | Command                                     |
| ---------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| [ESLint](https://eslint.org)                               | `eslint.config.js`           | TypeScript and React code. Flat config, with `@eslint/js`, the recommended `typescript-eslint` rules, `eslint-plugin-react-hooks`, and `eslint-plugin-react-refresh`. | `npm run lint` / `npm run lint:fix`         |
| [Prettier](https://prettier.io)                            | `.prettierrc.json`           | Formatting. All settings use the default value.                                                                                                                       | `npm run format` / `npm run format:check`   |
| [Stylelint](https://stylelint.io)                          | `.stylelintrc.json`          | CSS. Uses the standard, CSS Modules, and defensive CSS recommended configs. The rule `selector-class-pattern` allows the camelCase class names from CSS Modules.      | `npm run lint:css` / `npm run lint:css:fix` |
| [markdownlint](https://github.com/DavidAnson/markdownlint) | `.markdownlint-cli2.jsonc`   | Markdown. Uses the default rules, with exceptions for sentence-length lines and the HTML logo image.                                                                  | `npm run lint:md` / `npm run lint:md:fix`   |
| [cspell](https://cspell.org)                               | `cspell.json`                | Spelling, in code and in docs. Set to British English (`en-GB`), to match this repository.                                                                            | `npm run spellcheck`                        |
| [npm-package-json-lint](https://npmpackagejsonlint.org)    | `.npmpackagejsonlintrc.json` | `package.json` validity. Requires an exact version, with no `^` and no `~` prefix, for each dependency and each dev dependency.                                       | `npm run lint:package-json`                 |

The ESLint config lists `eslint-config-prettier` last.
This turns off every ESLint formatting rule that could conflict with Prettier, so the two tools never disagree.

The Markdown check includes files in hidden directories, such as `.claude/skills`.
It excludes dependencies in `node_modules`, build output in `dist`, and Git metadata in `.git`.
The configuration disables `MD013` to permit one sentence per line.
It allows only the `img` HTML element under `MD033` for the README logo.

Run every check above, plus the tests, plus a production build, together with this command:

```bash
npm run validate
```

The test runner does not type-check a file, only transpile it, so add the build step to catch a type error the tests miss.

## Continuous integration

The file `.github/workflows/validate.yml` sets up a GitHub Actions workflow.
This workflow runs `npm run validate` - the full check above, with the tests and the build - on each pull request against `main`.
The workflow first installs Chromium through Playwright on the runner, since the tests need a real browser, not jsdom (see [Tests](#tests)).

This workflow shows a pass or fail check on each pull request.
To block a bad pull request from merging, require a pull request for each change to `main`, and set this workflow as a required status check:

1. Go to **Settings → Branches → Add branch protection rule** for `main`.
2. Turn on "Require a pull request before merging".
3. Turn on "Require status checks to pass before merging". Select the `validate` check.

With this setup, each change to `main` goes through a pull request, and the `validate` check must pass before GitHub allows the merge.
Netlify's own Git integration then deploys `main` as usual, so a broken change never reaches `main`, and never reaches the live site.

## Theming (light / dark mode)

The brand colours come from the HessellMakes colour guide, `ColourGuide.pdf`: Aussie Blue (`#1F305E`), English Red (`#C93C47`), Cream (`#CEB99F`), Black, and White.
These colours live in `src/theme/colors.ts`.

- `src/theme/theme.css` sets CSS variables - for example `--color-bg`, `--color-text`, `--color-primary`, and `--color-danger` - for `[data-theme="light"]` and for `[data-theme="dark"]`.
  Each component must use these variables, never a fixed colour value.
- Use `--color-primary` and `--color-primary-text` for every regular button and interactive state - Aussie Blue in light mode, Cream in dark mode.
  Use `--color-danger` and `--color-danger-text` (English Red) only for a negative or destructive action; the site has no such action yet.
- `src/theme/ThemeContext.tsx` exports `ThemeProvider` and the hook `useTheme()`.
  On start, the provider reads the theme from `localStorage`, or from the browser setting `prefers-color-scheme` when `localStorage` has no theme, and it saves each change.
- `src/components/ThemeToggle.tsx` is a button.
  A click on this button switches between light mode and dark mode, through the function `useTheme().toggleTheme()`.

To use the theme in a new part of the app, call `useTheme()` from any child component.
The file `src/App.tsx` already wraps the app in `<ThemeProvider>`.

## Styling: CSS Modules

Component styles and page styles use [CSS Modules](https://vite.dev/guide/features.html#css-modules).
Each style sheet has the name `*.module.css`, for example `NavMenu.module.css`, and each one is imported as a JS object:

```tsx
import styles from './NavMenu.module.css'

<div className={styles.navMenu}>
```

Vite scopes each class name to its own component automatically, so a class name can stay short - for example `.link`, `.toggle`, or `.card` - with no collision across files.
To combine multiple classes, use a template string, for example `` `${styles.cta} ${styles.ctaPrimary}` ``.
A test that checks a class name, for example an active nav link, must import the same `styles` object; do not hardcode the generated class string in a test.

The global design tokens and the style reset, in `src/theme/theme.css` and `src/index.css`, are not CSS Modules - this is correct by design.
These 2 files set CSS variables on `:root` and on `[data-theme]`, and base element styles that must apply across the whole page.
CSS Modules scope styles to one component, so CSS Modules do not fit this purpose.

## Responsive layout

The site works from phone widths up to laptop and desktop widths:

- `index.html` sets the tag `<meta name="viewport" content="width=device-width, initial-scale=1.0">`, and `src/index.css` sets a global `box-sizing: border-box` reset.
- Each grid, for example the features grid and the gallery grid, uses `repeat(auto-fit, minmax(...))`.
  Because of this, the columns collapse as the viewport narrows, with no separate breakpoint needed.
- The breakpoint `@media (width <= 640px)`, for a phone-sized screen, reduces the padding, stacks the hero call-to-action buttons, makes the order submit button full width, and shrinks the header.
  The breakpoint `@media (width <= 380px)` hides the wordmark text, on a very narrow phone, to keep room for the hamburger icon and the theme toggle.
- The hero heading uses `clamp()` for its font size, so the font size scales smoothly between phone width and laptop width, with no sudden jump at a fixed breakpoint.

## Pages & navigation

The routing uses [React Router](https://reactrouter.com), in declarative mode, through `BrowserRouter`.
Because of this, a URL looks like `/portfolio`, not `/#/portfolio`.
This setup needs the SPA fallback rewrite rule described in [Deploying to a CDN](#deploying-to-a-cdn): each path resolves to the same `index.html` file, and React Router then reads the route from the real URL path.

- `/` - Home, in `src/pages/Home.tsx`. This page has the hero section and the features section.
- `/portfolio` - Portfolio, in `src/pages/Portfolio.tsx`.
  Old `/gallery` and `/site/gallery` URLs redirect to `/portfolio`.
  This page shows a grid of custom soccer balls.
  A click opens a dialog with the completion date, construction details, and story.
  Entries with an Instagram URL also show an embedded reel and a direct link.
  Entries without a URL show only their details.
  The iframe follows Instagram's reported content height, so scrolling stays on the dialog.
- `/shop` - Shop, in `src/pages/Shop.tsx`.
  This page sells the balls from the Square catalogue.
  The old `/shop2` URL redirects to `/shop`.
  It also has a custom ball section, which opens the order form in a dialog.
- `/cart` - Cart, in `src/pages/Cart.tsx`.
  This page lists the balls in the cart and starts the Square checkout.
- `/about` - About, in `src/pages/About.tsx`.
  This page has a founder blurb and a portrait.
  The portrait uses `src/assets/emily.webp` and keeps the photograph's original proportions.
- `/design` - Design, in `src/pages/Design.tsx`.
  This page shows the brand colour palette.
  By design, this page is not linked from the nav or other UI.
  A visitor can reach this page only through the direct URL.
- `/order` - Order, in `src/pages/Order.tsx`.
  This page collects custom ball enquiries through Netlify Forms.
  It accepts optional image and PDF attachments.
  The nav links to this page.
- `/shipping-returns` - Shipping and returns, in `src/pages/ShippingReturns.tsx`.
  The footer and the cart link to this page.
  Update the text when the shipping prices, the US duty, or the return terms change.
- `/privacy` - Privacy, in `src/pages/Privacy.tsx`.
  The footer and the order form link to this page.
  Update the text and its date when the site collects or shares different data.

Each page renders inside `AppLayout`, in `src/components/AppLayout.tsx`.
`AppLayout` renders the shared header (the logo, the hamburger nav, and the theme toggle) and the footer, around a React Router `<Outlet />`.
The hamburger menu links to Home, Portfolio, Shop, Order, and About, and highlights the active page.
`AppLayout` and `NavMenu` link to each other page with a route-relative path, not an absolute path, so they need no change if the site's mount path ever changes again.

Old `/site` URLs redirect to the corresponding root paths.
The redirects preserve query strings and anchors.
The host applies permanent redirects from `public/_redirects` before the SPA fallback.
React Router also redirects old URLs during local development.

## SEO

`index.html` sets a default page title, a default meta description, a canonical link, an `og:*` and a `twitter:*` preview tag, and a `LocalBusiness` JSON-LD block, each with the production domain, `https://hessellmakes.com.au`.
These defaults are for a crawler that does not run JavaScript, for example a social media link preview bot.

Each page then calls `useSeo`, in `src/hooks/useSeo.ts`, with its own short title and its own 1 or 2 sentence description.
This hook overrides the document title, the meta description, the canonical link, the robots directive, and the preview tags, for a crawler or a browser that does run JavaScript.
Each page reads its indexing setting from `src/siteRoutes.ts`.
A page with `indexable: false` passes `noindex: true` to the hook.

The Portfolio page also calls `useJsonLd`, in `src/hooks/useJsonLd.ts`, to add `Product` structured data for the ball shown in the open dialog.

- `public/favicon.svg` is the browser tab icon, the "H" mark from the logo, in Aussie Blue.
- `public/og-image.webp` is the default social media preview image, a photo of the Triple Truchet Tile ball.
- `public/robots.txt` allows every crawler, and points to the sitemap.
- The Vite build generates `dist/sitemap.xml` from `src/siteRoutes.ts`.
  It lists Home, Portfolio, Shop, About, Order, Shipping and returns, and Privacy at their root paths.
  It excludes Cart and Design, which use noindex.

To add a page, add its path and indexing setting to `src/siteRoutes.ts`.
Add its component to the page map in `src/App.tsx`.
Use `noindex: !siteRoutes.<page>.indexable` in the page's `useSeo` call.
Each production build then updates the sitemap automatically.
The validation tests check the generated XML and excluded routes.
The sitemap omits modification dates until accurate content dates exist.
If the domain changes, update `siteOrigin`, `public/robots.txt`, and `index.html`.

## Project structure

```text
index.html                       Entry HTML page
src/main.tsx                      App entry point
src/App.tsx                       Sets up ThemeProvider + BrowserRouter + routes
src/theme/colors.ts                Brand colour tokens
src/theme/theme.css                Light/dark CSS variables (global, not a module)
src/theme/ThemeContext.tsx         Theme provider & useTheme hook
src/components/AppLayout.tsx       Shared header/nav/footer chrome
src/components/AppLayout.module.css AppLayout styles
src/components/NavMenu.tsx         Hamburger navigation menu (+ theme toggle)
src/components/NavMenu.module.css  NavMenu styles
src/components/ThemeToggle.tsx     Sun/moon light/dark mode toggle
src/components/ThemeToggle.module.css ThemeToggle styles
src/components/Logo.tsx            HessellMakes icon mark
src/pages/Home.tsx                 Home page
src/pages/Home.module.css          Home styles
src/pages/Portfolio.tsx              Portfolio page (soccer balls + info dialog)
src/pages/Portfolio.module.css       Portfolio styles
src/pages/About.tsx                About page (founder blurb + portrait)
src/pages/About.module.css         About styles
src/components/FounderPortrait.tsx Placeholder founder portrait glyph
src/pages/Design.tsx               Design page (brand palette; not linked from the nav)
src/pages/Design.module.css        Design styles
src/pages/Order.tsx                Order page (custom ball enquiry form)
src/pages/Order.module.css         Order page styles
src/components/OrderForm.tsx       Custom ball enquiry form
src/components/OrderForm.module.css Order form styles
src/data/soccerBalls.ts            Soccer ball product data (name, photo, description)
src/assets/gallery/                Soccer ball product photos
src/setupTests.ts                  Test setup (jest-dom matchers)
vite.config.ts                     Build & test configuration
tsconfig*.json                      TypeScript configuration
```
