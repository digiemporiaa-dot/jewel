import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategoryListing, getFilterFacets, parseListingParams } from '@/lib/storefront';
import { getSessionToken } from '@/lib/session';
import { getWishlistProductIds } from '@/lib/wishlist';
import ListingView from '@/components/storefront/ListingView';
import { buildMetadata } from '@/lib/seo/metadata';
import { listingTitle, listingDescription } from '@/lib/seo/templates';
import { getStoreFacts } from '@/lib/seo/store-facts';

export const dynamic = 'force-dynamic';

type Params = { category: string };
type Search = Record<string, string | undefined>;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { category } = await params;
  const listing = await getCategoryListing(category, {});
  // `notFound()` here, not a "Not found" metadata object.
  //
  // `generateMetadata` resolving successfully commits the response headers, so
  // a `notFound()` later in the page body renders the not-found UI inside a
  // body that has already been sent as **200**. Google indexes those as thin
  // duplicate pages, and every renamed slug quietly becomes one. Throwing from
  // metadata sets the status before anything is flushed.
  if (!listing) notFound();
  return buildMetadata({
    path: `/c/${category}`,
    fallbackTitle: listingTitle({ name: listing.title, description: listing.description, total: listing.total, kind: 'category' }),
    seoTitle: listing.seo.seoTitle,
    seoDescription: listing.seo.seoDescription,
    fallbackDescription: listingDescription(
      { name: listing.title, description: listing.description, total: listing.total, kind: 'category' },
      await getStoreFacts()
    ),
    ogImageUrl: listing.seo.ogImageUrl,
    // A listing with no image of its own shares as its first piece, not as nothing.
    fallbackImage: listing.seo.image ?? listing.items[0]?.image ?? null,
    canonicalUrl: listing.seo.canonicalUrl,
    noIndex: listing.seo.noIndex,
  });
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Search>;
}) {
  const { category } = await params;
  const sp = await searchParams;
  const listing = await getCategoryListing(category, parseListingParams(sp));
  if (!listing) notFound();

  const [facets, saved] = await Promise.all([getFilterFacets(), getWishlistProductIds(await getSessionToken())]);

  return (
    <ListingView listing={listing} facets={facets} savedIds={saved} basePath={`/c/${category}`} searchParams={sp} />
  );
}
