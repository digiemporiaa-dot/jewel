/**
 * Titles and descriptions written from what a page actually contains, for
 * when the shop has not written its own.
 *
 * Before this, a page with no SEO fields fell through to the site tagline, so
 * the home page, four category pages and every policy page shared one meta
 * description ("Fine jewellery, Crafted with Love"), and categories were titled
 * "Rings Jewellery". Google treats repeated descriptions as no description and
 * writes its own snippet. These read the entity and the shop's real terms, so
 * every page gets a distinct, accurate line.
 *
 * An admin-entered SEO title or description always wins; this is only the
 * fallback. Pure, so it is tested directly.
 */

/** What every description may truthfully say about the shop. */
export type StoreFacts = {
  brandName: string;
  city: string | null;
  /** True when no order is ever charged for shipping. */
  freeShipping: boolean;
  /** Return window in days, or null when not stated. */
  returnDays: number | null;
};

const DESCRIPTION_LIMIT = 160;

/** Cut on a word boundary, never mid-word, with no trailing punctuation clutter. */
export function clip(text: string, max = DESCRIPTION_LIMIT): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.5 ? cut.slice(0, space) : cut).replace(/[\s,;:–-]+$/, '')}…`;
}

/** Plain text from operator-written copy that may carry markup. */
export function plain(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Append sentences while they fit, so the most important ones always survive. */
function joinWithin(parts: (string | null | undefined)[], max = DESCRIPTION_LIMIT): string {
  let out = '';
  for (const raw of parts) {
    const part = raw?.trim();
    if (!part) continue;
    const next = out ? `${out} ${part}` : part;
    if (next.length > max) {
      if (!out) return clip(part, max);
      break;
    }
    out = next;
  }
  return out;
}

const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

/** "free insured delivery across India and 7-day returns", from the shop's own terms. */
function serviceLine(f: StoreFacts): string | null {
  const bits = [
    f.freeShipping ? 'free insured delivery across India' : null,
    f.returnDays && f.returnDays > 0 ? `${f.returnDays}-day returns` : null,
  ].filter(Boolean);
  if (bits.length === 0) return null;
  const line = bits.join(' and ');
  return `${line[0]!.toUpperCase()}${line.slice(1)}.`;
}

// ── Products ─────────────────────────────────────────────────────────────────

export type ProductFacts = {
  name: string;
  categoryName: string;
  metalName: string | null;
  /** GOLD, SILVER… */
  metalType: string | null;
  purityName: string | null;
  shortDescription: string | null;
  /** True when the piece carries a BIS hallmark. */
  hallmarked: boolean;
};

/**
 * "22K Gold Mangalsutra – BIS Hallmarked". The site template adds the brand, so
 * this stays short enough that the whole title shows in results.
 */
export function productTitle(p: ProductFacts, max = 44): string {
  const name = p.name.trim();
  const suffix = p.hallmarked
    ? 'BIS Hallmarked'
    : !name.toLowerCase().includes(p.categoryName.toLowerCase())
      ? p.categoryName
      : null;
  const withSuffix = suffix ? `${name} – ${suffix}` : name;
  return withSuffix.length <= max ? withSuffix : name;
}

/** "22K gold", or "925 silver" from "925 Silver" — the purity as a shopper says it. */
function purityPhrase(p: ProductFacts): string | null {
  if (!p.purityName) return null;
  const metal = (p.metalName ?? '').toLowerCase();
  const purity = p.purityName.trim();
  if (metal && purity.toLowerCase().includes(metal)) return purity.replace(new RegExp(p.metalName!, 'i'), metal);
  return metal ? `${purity} ${metal}` : purity;
}

export function productDescription(p: ProductFacts, store: StoreFacts): string {
  const metal = p.metalType === 'GOLD' || p.metalType === 'SILVER'
    ? [p.hallmarked ? 'BIS hallmarked' : null, purityPhrase(p), 'priced on today’s live rate']
        .filter(Boolean).join(', ')
    : null;
  return joinWithin([
    p.shortDescription ? sentence(plain(p.shortDescription)) : null,
    metal ? sentence(`${metal[0]!.toUpperCase()}${metal.slice(1)}`) : null,
    serviceLine(store),
    store.city ? `From ${store.brandName}, ${store.city}.` : null,
  ]);
}

// ── Categories and collections ───────────────────────────────────────────────

export type ListingFacts = {
  name: string;
  description: string | null;
  /** Products currently listed. */
  total: number;
  kind: 'category' | 'collection';
};

/**
 * What a category's pieces are called in a sentence: "rings", "gold jewellery",
 * and "wedding jewellery" rather than "wedding", which names an occasion, not
 * a thing you can buy.
 */
function listingNoun(name: string): string {
  const n = name.trim();
  if (/jewell?ery|mangalsutra/i.test(n) || /s$/i.test(n)) return n;
  return `${n} Jewellery`;
}

/** "Buy Rings Online" rather than "Rings Jewellery". */
export function listingTitle(l: ListingFacts): string {
  const name = l.name.trim();
  if (l.kind === 'collection') return /collection/i.test(name) ? name : `${name} Collection`;
  if (/^new arrivals?$/i.test(name)) return 'New Arrivals – Latest Jewellery Designs';
  return /^buy\b/i.test(name) ? name : `Buy ${listingNoun(name)} Online`;
}

export function listingDescription(l: ListingFacts, store: StoreFacts): string {
  const lower = (l.kind === 'category' && !/^new arrivals?$/i.test(l.name.trim()) ? listingNoun(l.name) : l.name.trim()).toLowerCase();
  // No "hallmarked" here: a category can mix hallmarked gold with gold-plated
  // pieces, and a claim that is false for some of the page is a bad snippet.
  const where = `${store.brandName}${store.city ? `, ${store.city}` : ''}`;
  const count = l.total > 1 ? `: ${l.total} designs` : '';
  return joinWithin([
    l.description ? sentence(plain(l.description)) : null,
    `Shop ${lower} at ${where}${count}, priced on today’s live rates.`,
    serviceLine(store),
  ]);
}

// ── Content pages ────────────────────────────────────────────────────────────

/** The opening of a content page, which is what it is about. */
export function contentDescription(texts: (string | null | undefined)[]): string | null {
  const text = plain(texts.filter(Boolean).join(' '));
  return text ? clip(text) : null;
}
