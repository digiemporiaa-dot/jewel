import 'server-only';
import { prisma } from '@/lib/prisma';
import { getStoreSettings } from '@/lib/store';
import { siteUrl } from '@/lib/seo/settings';
import type { MerchantProduct } from '@/lib/merchant/provider';
import { priceProducts } from '@/lib/pricing/resolve';
import { pickListingVariant } from '@/lib/merchant/listing';

/**
 * The catalogue, as a shopping channel needs to see it.
 *
 * One reader for the Content API push and the XML feed both, because two
 * readers is how the feed and the API start advertising different prices for
 * the same piece — which is the exact failure this feature exists to prevent.
 */

/** What a listing needs before it is worth sending. */
export type Skipped = { sku: string; reason: string };

export async function catalogueForMerchant(): Promise<{ items: MerchantProduct[]; skipped: Skipped[] }> {
  const [store, products] = await Promise.all([
    getStoreSettings(),
    prisma.product.findMany({
      // `noIndex` is honoured here too. A product the shop has told search
      // engines to ignore should not reappear as a paid Shopping listing.
      where: { isActive: true, deletedAt: null, publishedAt: { not: null }, noIndex: false },
      select: {
        id: true, sku: true, name: true, slug: true, shortDescription: true, description: true,
        metalColor: true, fulfilmentType: true,
        category: { select: { name: true } },
        metal: { select: { name: true } },
        purity: { select: { name: true } },
        images: { where: { type: 'IMAGE' }, orderBy: [{ isPrimary: 'desc' }, { order: 'asc' }], select: { url: true }, take: 10 },
        variants: {
          where: { isActive: true },
          select: { id: true, inventory: { select: { stockQty: true, reservedQty: true } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const base = siteUrl().replace(/\/$/, '');
  // Live prices, per variant, computed the way the product page computes them.
  const pricing = await priceProducts(products.map((p) => p.id));
  const items: MerchantProduct[] = [];
  const skipped: Skipped[] = [];

  /**
   * Absolute, always.
   *
   * Image URLs in this database are a mix: uploads to R2 come back absolute,
   * and seeded or hand-entered ones are site-relative (`/products/ring.jpg`).
   * A relative path renders correctly on our own pages and is rejected by
   * Google for every item that carries one — the feed is fetched from outside,
   * where `/products/ring.jpg` means nothing. Caught by reading a real feed,
   * not by any test that used a fixture.
   */
  const absolute = (url: string): string | null => {
    const trimmed = url.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `${base}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  };

  for (const p of products) {
    // A listing with no price is rejected by Google and, worse, a listing with
    // a *wrong* price gets the item suspended. Priced live here, per variant,
    // rather than from the cached `priceFrom`, which lags a rate change until
    // the next reprice and is the cheapest variant whether or not it is buyable.
    const madeToOrder = p.fulfilmentType === 'MADE_TO_ORDER';
    const variantPrices = new Map((pricing.get(p.id)?.variants ?? []).map((v) => [v.variantId, v.breakup?.unitTotal ?? null]));
    // The variant the product page opens on, so the listed price is the one a
    // shopper sees on arrival (lib/merchant/listing).
    const listed = pickListingVariant(
      p.variants.map((v) => {
        const free = Math.max(0, (v.inventory?.stockQty ?? 0) - (v.inventory?.reservedQty ?? 0));
        return { id: v.id, inStock: madeToOrder || free > 0, price: variantPrices.get(v.id) ?? null };
      })
    );
    if (!listed || listed.price === null) {
      skipped.push({ sku: p.sku, reason: 'no price could be computed (check the metal rate and weights)' });
      continue;
    }
    const image = p.images[0] ? absolute(p.images[0].url) : null;
    if (!image) {
      // Google requires an image. Sending the item without one earns a
      // disapproval rather than a listing.
      skipped.push({ sku: p.sku, reason: 'no image' });
      continue;
    }

    /**
     * Made to order is in stock, whatever the shelf says.
     *
     * `addToCart` is the authority on what can be bought, and it caps quantity
     * against stock only for ready-to-ship pieces — a made-to-order piece is
     * unbounded, because it has not been made yet. Advertising those as out of
     * stock suppresses them from Shopping entirely; on the seeded catalogue that
     * was three of twenty, and a jeweller's made-to-order share is usually far
     * higher than a shelf-stock retailer's.
     *
     * That rule lives in the `inStock` above; a product with no active variant
     * has nothing to list and is skipped.
     */
    const buyable = listed.inStock;

    items.push({
      offerId: p.sku,
      title: p.name,
      description: p.shortDescription ?? p.description ?? p.name,
      link: `${base}/p/${p.slug}`,
      imageLink: image,
      additionalImageLinks: p.images.slice(1, 10).map((i) => absolute(i.url)).filter((u): u is string => u !== null),
      availability: buyable ? 'in stock' : 'out of stock',
      price: listed.price,
      currency: store.currency,
      brand: store.brandName,
      material: p.metal?.name ?? null,
      color: p.metalColor,
      purity: p.purity?.name ?? null,
      category: p.category.name,
    });
  }

  return { items, skipped };
}
