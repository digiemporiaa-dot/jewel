/**
 * Gold and silver rate import (every 30 minutes) from a public rate page (default: All India Bullion,
 * Delhi). The page shows a "Gold Price In Karat" panel, e.g.
 *
 *   24K  ₹1,30,034  per 10 g
 *   22K  ₹1,19,111  per 10 g
 *   18K  ₹97,526    per 10 g
 *
 * This module only reads the page as a normal visitor would. It never applies
 * a rate it cannot verify: the three karats must be internally consistent
 * (22K ≈ 91.6% and 18K ≈ 75% of 24K), plausible, and close to the current rate.
 * Anything else fails the run, keeps the existing rate, and shows on the admin
 * dashboard as a failed job.
 */

export const DEFAULT_GOLD_RATE_URL = 'https://allindiabullion.com/gold-rate/delhi/delhi';

export const KARATS = ['24K', '22K', '18K'] as const;
export type Karat = (typeof KARATS)[number];

/** ₹ per gram, two decimals, as strings (Decimal-safe). */
export type GoldRates = Record<Karat, string>;

/** Expected fraction of the 24K rate. */
const RATIO: Record<Karat, number> = { '24K': 1, '22K': 22 / 24, '18K': 18 / 24 };
/** Allowed drift of a karat's ratio from the expected one (dealers round). */
const RATIO_TOLERANCE = 0.025;
/** Plausible 24K ₹/gram band. Wide on purpose: it only catches unit mistakes. */
const MIN_24K_PER_GRAM = 2_000;
const MAX_24K_PER_GRAM = 100_000;

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ', '&amp;': '&', '&#8377;': '₹', '&#x20B9;': '₹', '&#x20b9;': '₹', '&rupee;': '₹', '&quot;': '"', '&#39;': "'",
};

/** Visible text of an HTML page, one text run per line. */
export function htmlToLines(html: string): string[] {
  const text = html
    .replace(/<(script|style|noscript|template)[\s\S]*?<\/\1>/gi, '\n')
    .replace(/<[^>]+>/g, '\n')
    .replace(/&[#a-z0-9]+;/gi, (e) => ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? ' ');
  return text
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/**
 * "<karat> <₹price> per <n> g", matched on the panel's text joined into one run.
 * The live page splits a label across elements ("24" and "K" in separate tags),
 * so matching line by line missed every card; joining first makes the pattern
 * independent of how the card is marked up. The look-behind stops "24" inside
 * a price such as "₹1,24,426" being read as a label.
 */
const KARAT_PRICE =
  /(?<![\d,.])(24|22|18)\s*K(?:arat|t)?\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)\s*per\s*(10|1)?\s*(?:grams|gram|gms|gm|g)\b\.?/gi;

type Candidate = { karat: Karat; perGram: number; raw: string };

/** Find every "<karat> ₹<price> per <n> g" in the given text runs. */
export function findKaratPrices(lines: string[]): Candidate[] {
  const text = lines.join(' ');
  const out: Candidate[] = [];
  for (const m of text.matchAll(KARAT_PRICE)) {
    const karat = `${m[1]}K` as Karat;
    const grams = Number(m[3] ?? '1');
    const value = Number(m[2]!.replace(/,/g, ''));
    if (Number.isFinite(value) && value > 0) {
      out.push({ karat, perGram: value / grams, raw: m[0].replace(/\s+/g, ' ') });
    }
  }
  return out;
}

export class GoldFeedError extends Error {}

/** Plausible fine (999) silver ₹/gram. Wide on purpose: it only catches unit mistakes. */
const MIN_SILVER_PER_GRAM = 30;
const MAX_SILVER_PER_GRAM = 2_000;

const num = (raw: string) => Number(raw.replace(/,/g, ''));

/**
 * Fine (999) silver, ₹ per gram, from the page's "Silver Products" panel:
 * "RETAIL 999 per kg ₹1,53,378". The page repeats the same number elsewhere
 * ("Silver ₹1,53,378 per kg", "1 kg silver price ₹1,53,378"); when those are
 * present they must agree, so a misread panel is caught rather than applied.
 */
export function parseSilverRate(html: string): { perGram999: string; evidence: string[] } {
  const text = htmlToLines(html).join(' ');
  const retail = text.match(/RETAIL\s*999\s*per\s*kg\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)/i);
  if (!retail) {
    throw new GoldFeedError('No "RETAIL 999 per kg" silver price found on the page. The page layout may have changed.');
  }
  const perKg = num(retail[1]!);
  const checks = [
    /\bSilver\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)\s*per\s*kg/i,
    /\b1\s*kg\s*silver\s*price\s*(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d+)?)/i,
  ];
  const evidence = [retail[0].replace(/\s+/g, ' ')];
  for (const re of checks) {
    const m = text.match(re);
    if (!m) continue;
    if (Math.abs(num(m[1]!) / perKg - 1) > 0.005) {
      throw new GoldFeedError(`Conflicting silver prices on the page: "${evidence[0]}" vs "${m[0]}".`);
    }
    evidence.push(m[0].replace(/\s+/g, ' '));
  }
  const perGram = perKg / 1000;
  if (!(perGram >= MIN_SILVER_PER_GRAM && perGram <= MAX_SILVER_PER_GRAM)) {
    throw new GoldFeedError(`Silver rate ₹${perGram.toFixed(2)}/g is outside the plausible range; refusing it.`);
  }
  return { perGram999: perGram.toFixed(2), evidence };
}

/**
 * A silver purity's rate from the fine-silver rate, by its fineness:
 * 925 silver = 999 rate × 0.925. Fine silver (0.999 and above) takes the 999
 * rate as it is.
 */
export function silverRateFor(perGram999: string, fineness: number): string {
  const factor = fineness >= 0.999 ? 1 : fineness;
  return (Number(perGram999) * factor).toFixed(2);
}

/** Parse and validate. Throws GoldFeedError with a readable reason. */
export function parseGoldRates(html: string): { rates: GoldRates; evidence: string[] } {
  const lines = htmlToLines(html);
  // Prefer the "Gold Price In Karat" panel when it is there.
  const panel = lines.findIndex((l) => /gold price in karat/i.test(l));
  const candidates = findKaratPrices(panel >= 0 ? lines.slice(panel) : lines);

  const rates: Partial<Record<Karat, number>> = {};
  const evidence: string[] = [];
  for (const karat of KARATS) {
    const found = candidates.filter((c) => c.karat === karat);
    if (!found.length) {
      throw new GoldFeedError(`No ${karat} price found on the page. The page layout may have changed.`);
    }
    const first = found[0]!;
    // The same karat can appear once per unit tab; they must agree.
    for (const other of found.slice(1)) {
      if (Math.abs(other.perGram / first.perGram - 1) > 0.005) {
        throw new GoldFeedError(`Conflicting ${karat} prices on the page: "${first.raw}" vs "${other.raw}".`);
      }
    }
    rates[karat] = first.perGram;
    evidence.push(first.raw);
  }

  const r24 = rates['24K']!;
  if (r24 < MIN_24K_PER_GRAM || r24 > MAX_24K_PER_GRAM) {
    throw new GoldFeedError(`24K rate ₹${r24.toFixed(2)}/g is outside the plausible range; refusing it.`);
  }
  for (const karat of KARATS) {
    const ratio = rates[karat]! / r24;
    if (Math.abs(ratio - RATIO[karat]) > RATIO_TOLERANCE) {
      throw new GoldFeedError(
        `${karat} is ${(ratio * 100).toFixed(1)}% of 24K, expected about ${(RATIO[karat] * 100).toFixed(1)}%; refusing the rates.`
      );
    }
  }

  return {
    rates: Object.fromEntries(KARATS.map((k) => [k, rates[k]!.toFixed(2)])) as GoldRates,
    evidence,
  };
}

/** Reject a day-on-day move larger than `maxChangePct` against the current rate. */
export function checkMove(karat: string, current: string | null, next: string, maxChangePct: number): void {
  if (!current) return;
  const move = Math.abs(Number(next) / Number(current) - 1) * 100;
  if (move > maxChangePct) {
    throw new GoldFeedError(
      `${karat} would move ${move.toFixed(1)}% (₹${current} → ₹${next} per gram), more than the ${maxChangePct}% limit. ` +
        'Check the source and enter the rate by hand if it is right.'
    );
  }
}
