import 'server-only';
import { MetalType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { applyRateChange } from '@/lib/admin/rates';
import {
  DEFAULT_GOLD_RATE_URL, KARATS, GoldFeedError, checkMove, parseGoldRates, type GoldRates, type Karat,
} from '@/lib/pricing/gold-feed';

export type GoldSyncResult = {
  source: string;
  rates: GoldRates;
  evidence: string[];
  applied: Array<{ karat: Karat; from: string | null; to: string }>;
  unchanged: Karat[];
  missingPurity: Karat[];
  dryRun: boolean;
};

const config = () => ({
  url: process.env.GOLD_RATE_SOURCE_URL || DEFAULT_GOLD_RATE_URL,
  maxChangePct: Number(process.env.GOLD_RATE_MAX_CHANGE_PCT || 8),
});

async function fetchPage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'MayaJewellers-RateSync/1.0 (rate check every 30 min)', Accept: 'text/html' },
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new GoldFeedError(`Rate page answered HTTP ${res.status}; rates were not changed.`);
  return res.text();
}

/** Purities of the gold metal, keyed by karat label ("22K"). */
async function goldPurities(): Promise<Map<Karat, string>> {
  const rows = await prisma.purity.findMany({
    where: { metal: { type: MetalType.GOLD } },
    select: { id: true, name: true },
  });
  const map = new Map<Karat, string>();
  for (const row of rows) {
    const label = row.name.replace(/\s+/g, '').toUpperCase().replace(/KT$|KARAT$|CARAT$/, 'K');
    const karat = KARATS.find((k) => label === k);
    if (karat && !map.has(karat)) map.set(karat, row.id);
  }
  return map;
}

/**
 * Fetch, verify and (unless `dryRun`) apply today's gold rates. All checks run
 * before anything is written, so a bad page changes nothing.
 *
 * `acceptLargeMove` skips only the day-on-day limit, for a person bringing a
 * stale rate up to date by hand. The page's own consistency checks still apply.
 */
export async function syncGoldRates(
  { dryRun = false, acceptLargeMove = false } = {}
): Promise<GoldSyncResult> {
  const { url, maxChangePct } = config();
  const { rates, evidence } = parseGoldRates(await fetchPage(url));

  const purities = await goldPurities();
  const current = await prisma.metalRate.findMany({
    where: { isCurrent: true, purityId: { in: [...purities.values()] } },
    select: { purityId: true, ratePerGram: true },
  });
  const currentByPurity = new Map(current.map((r) => [r.purityId, r.ratePerGram.toFixed(2)]));

  const plan: Array<{ karat: Karat; purityId: string; from: string | null; to: string }> = [];
  const unchanged: Karat[] = [];
  const missingPurity: Karat[] = [];
  for (const karat of KARATS) {
    const purityId = purities.get(karat);
    if (!purityId) { missingPurity.push(karat); continue; }
    const from = currentByPurity.get(purityId) ?? null;
    if (!acceptLargeMove) checkMove(karat, from, rates[karat], maxChangePct);
    if (from === rates[karat]) unchanged.push(karat);
    else plan.push({ karat, purityId, from, to: rates[karat] });
  }

  if (!dryRun) {
    const stamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
    for (const step of plan) {
      await applyRateChange(step.purityId, step.to, null, `Auto: ${new URL(url).hostname} (${stamp} IST)`);
    }
  }

  return {
    source: url,
    rates,
    evidence,
    applied: plan.map(({ karat, from, to }) => ({ karat, from, to })),
    unchanged,
    missingPurity,
    dryRun,
  };
}
