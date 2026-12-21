/**
 * Opening the bag drawer from anywhere on the page.
 *
 * The drawer lives once in the storefront layout; whatever adds to the bag
 * announces it with an event rather than holding a reference to it, so the
 * buy box does not have to know where (or whether) the drawer is mounted.
 */
export const CART_DRAWER_EVENT = 'maya:bag-open';

export type CartDrawerDetail = {
  /** The variant just added, so the drawer can point it out. */
  addedVariantId?: string | null;
};

export function openCartDrawer(detail: CartDrawerDetail = {}): void {
  window.dispatchEvent(new CustomEvent<CartDrawerDetail>(CART_DRAWER_EVENT, { detail }));
}
