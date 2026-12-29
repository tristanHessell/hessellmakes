export const siteOrigin = 'https://hessellmakes.com.au';

export const siteRoutes = {
  home: { path: '', indexable: true },
  portfolio: { path: 'portfolio', indexable: true },
  shop: { path: 'shop', indexable: false },
  shop2: { path: 'shop2', indexable: false },
  cart: { path: 'cart', indexable: false },
  about: { path: 'about', indexable: true },
  design: { path: 'design', indexable: false },
  order: { path: 'order', indexable: true },
  shippingReturns: { path: 'shipping-returns', indexable: true },
  privacy: { path: 'privacy', indexable: true },
} as const;

export type SitePage = keyof typeof siteRoutes;
