import Link from 'next/link';
import { breadcrumbLd, serialiseJsonLd, type Crumb } from '@/lib/seo/jsonld';
import { siteUrl } from '@/lib/seo/settings';

/**
 * "Home / Gold" above a listing, with the matching BreadcrumbList for search
 * engines. The last crumb is the page itself: shown, not linked.
 */
export default function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const all: Crumb[] = [{ name: 'Home', path: '/' }, ...crumbs];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serialiseJsonLd(breadcrumbLd(siteUrl(), all)) }}
      />
      <nav aria-label="Breadcrumb" className="text-xs text-ink-soft">
        <ol className="flex flex-wrap items-center gap-x-1">
          {all.map((c, i) => {
            const last = i === all.length - 1;
            return (
              <li key={c.path} className="flex items-center gap-x-1">
                {last ? (
                  <span aria-current="page" className="text-ink">{c.name}</span>
                ) : (
                  <>
                    <Link href={c.path} className="py-1 hover:text-brass">{c.name}</Link>
                    <span aria-hidden="true" className="mx-1">/</span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
