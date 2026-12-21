/**
 * Which variant a product is *listed* at.
 *
 * Google compares three prices for every Shopping item: the feed (or API) price,
 * the price in the page's Product structured data, and the price a shopper sees
 * when the page opens. They must be the same figure for the same variant, or the
 * item is disapproved for "price mismatch".
 *
 * They used to come from three different rules: the feed sent the cheapest
 * variant of all (`priceFrom`), the structured data did too, and the page opened
 * on the *first in-stock* variant. A chain whose 22-inch length was listed before
 * the 18-inch one opened at the dearer price. Everything now asks this one
 * function: the cheapest variant that can be bought, or failing that the
 * cheapest priced one, so the advertised price is the one on screen.
 *
 * Pure, so the rule can be tested on its own.
 */
export function pickListingVariant<T extends { inStock: boolean; price: string | null }>(variants: readonly T[]): T | null {
  const priced = variants.filter((v) => v.price !== null && Number.isFinite(Number(v.price)));
  const cheapest = (list: readonly T[]) =>
    list.reduce<T | null>((best, v) => (best === null || Number(v.price) < Number(best.price) ? v : best), null);
  return cheapest(priced.filter((v) => v.inStock)) ?? cheapest(priced) ?? variants[0] ?? null;
}
