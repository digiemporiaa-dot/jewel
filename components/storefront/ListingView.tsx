import Link from 'next/link';
import type { Listing } from '@/lib/storefront';
import ProductGrid from '@/components/storefront/ProductGrid';
import FilterSort from '@/components/storefront/FilterSort';
import Breadcrumbs from '@/components/storefront/Breadcrumbs';
import { faqLd, serialiseJsonLd, type Crumb } from '@/lib/seo/jsonld';
import { parseFaqs, paragraphs } from '@/lib/seo/faq';

// The same keys FilterSort counts as active filters.
const FILTER_KEYS = ['metal', 'purity', 'avail', 'occasion', 'priceMin', 'priceMax'];

type Facets = { metals: { label: string; value: string }[]; purities: string[]; occasions: string[] };

export default function ListingView({
  listing,
  facets,
  savedIds,
  basePath,
  searchParams,
  crumbs,
}: {
  listing: Listing;
  facets: Facets;
  savedIds?: Set<string>;
  basePath: string;
  searchParams: Record<string, string | undefined>;
  /** Trail after "Home", ending with this page. Defaults to just this page. */
  crumbs?: Crumb[];
}) {
  return (
    <div className="shell py-8 sm:py-12">
      <header className="mb-2">
        <Breadcrumbs crumbs={crumbs ?? [{ name: listing.title, path: basePath }]} />
        <h1 className="mt-2 text-3xl sm:text-4xl">{listing.title}</h1>
        {listing.description && <p className="mt-2 max-w-xl text-ink-soft">{listing.description}</p>}
      </header>

      <FilterSort facets={facets} total={listing.total} />

      <ProductGrid
        products={listing.items}
        savedIds={savedIds}
        filtered={FILTER_KEYS.some((k) => searchParams[k])}
      />

      {listing.totalPages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
          {listing.page > 1 && <PageLink basePath={basePath} searchParams={searchParams} page={listing.page - 1} label="← Previous" />}
          <span className="text-ink-soft">Page {listing.page} of {listing.totalPages}</span>
          {listing.page < listing.totalPages && <PageLink basePath={basePath} searchParams={searchParams} page={listing.page + 1} label="Next →" />}
        </nav>
      )}

      {/* Page one only: the same copy on every page of a listing is duplicate
          content, and page one is the one search sends people to. */}
      {listing.page === 1 && <ListingAbout title={listing.title} content={listing.content} faqs={listing.faqs} />}
    </div>
  );
}

function PageLink({
  basePath, searchParams, page, label,
}: {
  basePath: string; searchParams: Record<string, string | undefined>; page: number; label: string;
}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) if (v && k !== 'page') params.set(k, v);
  params.set('page', String(page));
  return <Link href={`${basePath}?${params.toString()}`} className="btn-outline text-xs">{label}</Link>;
}

/** What the category is, and its common questions, under the products. */
function ListingAbout({ title, content, faqs }: { title: string; content: string | null; faqs: string | null }) {
  const paras = paragraphs(content);
  const qa = parseFaqs(faqs);
  if (paras.length === 0 && qa.length === 0) return null;
  const ld = faqLd(qa);
  return (
    <section className="mt-16 border-t border-line pt-10 max-w-3xl" aria-labelledby="listing-about">
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialiseJsonLd(ld) }} />}
      {paras.length > 0 && (
        <>
          <h2 id="listing-about" className="text-2xl">About {title}</h2>
          <div className="mt-4 space-y-4 text-ink-soft leading-relaxed">
            {paras.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </>
      )}
      {qa.length > 0 && (
        <div className={paras.length > 0 ? 'mt-10' : ''}>
          <h2 id={paras.length > 0 ? undefined : 'listing-about'} className="text-2xl">Frequently asked questions</h2>
          <div className="mt-4 divide-y divide-line border-y border-line">
            {qa.map((f) => (
              <details key={f.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
                  {f.question}
                  <span aria-hidden="true" className="text-brass transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="mt-2 space-y-2 text-sm text-ink-soft leading-relaxed">
                  {paragraphs(f.answer).map((p, i) => <p key={i}>{p}</p>)}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
