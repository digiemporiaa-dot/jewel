import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCollectionListing, getFilterFacets, parseListingParams } from '@/lib/storefront';
import { getSessionToken } from '@/lib/session';
import { getWishlistProductIds } from '@/lib/wishlist';
import ListingView from '@/components/storefront/ListingView';
import { buildMetadata } from '@/lib/seo/metadata';
import { listingTitle, listingDescription } from '@/lib/seo/templates';
import { getStoreFacts } from '@/lib/seo/store-facts';

export const dynamic = 'force-dynamic';

type Params = { slug: string };
type Search = Record<string, string | undefined>;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getCollectionListing(slug, {});
  if (!listing) return { title: 'Not found', robots: { index: false, follow: false } };
  return buildMetadata({
    path: `/collection/${slug}`,
    fallbackTitle: listingTitle({ name: listing.title, description: listing.description, total: listing.total, kind: 'collection' }),
    seoTitle: listing.seo.seoTitle,
    seoDescription: listing.seo.seoDescription,
    fallbackDescription: listingDescription(
      { name: listing.title, description: listing.description, total: listing.total, kind: 'collection' },
      await getStoreFacts()
    ),
    ogImageUrl: listing.seo.ogImageUrl,
    fallbackImage: listing.seo.image ?? listing.items[0]?.image ?? null,
    canonicalUrl: listing.seo.canonicalUrl,
    noIndex: listing.seo.noIndex,
  });
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<Search>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const listing = await getCollectionListing(slug, parseListingParams(sp));
  if (!listing) notFound();

  const [facets, saved] = await Promise.all([getFilterFacets(), getWishlistProductIds(await getSessionToken())]);

  return (
    <ListingView listing={listing} facets={facets} savedIds={saved} basePath={`/collection/${slug}`} searchParams={sp}
      crumbs={[{ name: 'Collections', path: '/collections' }, { name: listing.title, path: `/collection/${slug}` }]} />
  );
}
