// Send the browser to another site, for example the Stripe Checkout page.
// The tests mock this module, because a real navigation stops the test page.
export function redirectTo(url: string): void {
  window.location.assign(url);
}
