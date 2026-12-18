import 'server-only';
import { MetalType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { applyRateChange } from '@/lib/admin/rates';
import {
  DEFAULT_GOLD_RATE_URL, KARATS, GoldFeedError, checkMove, parseGoldRates, parseSilverRate, silverRateFor,
  type GoldRates,
} from '@/lib/pricing/gold-feed';

type Change = { purity: string; from: string | null; to: string };

export type GoldSyncResult = {
  source: string;
  rates: GoldRates;
  /** Fine (999) silver ₹/gram as read from the page, or null when it was not found. */
  silver999: string | null;
  evidence: string[];
  applied: Change[];
  unchanged: string[];
  missingPurity: string[];
  /** Why silver was skipped this run, when it was. Gold is still applied. */
  silverError: string | null;
  dryRun: boolean;
};

/**
 * Gold was applied but silver was not. Thrown after the writes, so the job is
 * recorded as failed (and shows under System health) without holding gold back.
 */
export class SilverSkippedError extends GoldFeedError {
  constructor(readonly result: GoldSyncResult) {
    super(`Gold rates updated; silver skipped: ${result.silverError}`);
  }
}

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

type Target = { purityId: string; name: string; to: string };

/** Gold purities matched to the karats on the page ("22K", "22 KT", "22 Karat"). */
async function goldTargets(rates: GoldRates): Promise<{ targets: Target[]; missing: string[] }> {
  const rows = await prisma.purity.findMany({
    where: { metal: { type: MetalType.GOLD } },
    select: { id: true, name: true },
  });
  const targets: Target[] = [];
  const missing: string[] = [];
  for (const karat of KARATS) {
    const row = rows.find(
      (r) => r.name.replace(/\s+/g, '').toUpperCase().replace(/KT$|KARAT$|CARAT$/, 'K') === karat
    );
    if (row) targets.push({ purityId: row.id, name: karat, to: rates[karat] });
    else missing.push(karat);
  }
  return { targets, missing };
}

/** Every active silver purity, priced from the fine-silver rate by its fineness. */
async function silverTargets(perGram999: string): Promise<Target[]> {
  const rows = await prisma.purity.findMany({
    where: { metal: { type: MetalType.SILVER }, isActive: true },
    select: { id: true, name: true, fineness: true },
  });
  return rows.map((r) => ({ purityId: r.id, name: r.name, to: silverRateFor(perGram999, Number(r.fineness)) }));
}

/**
 * Fetch, verify and (unless `dryRun`) apply the gold and silver rates. All
 * checks run before anything is written, so a bad page changes nothing.
 *
 * Silver is checked separately from gold: if its panel cannot be read, or its
 * move is too large, gold is still applied and `silverError` says why silver
 * was not.
 *
 * `acceptLargeMove` skips only the move limit, for a person bringing a stale
 * rate up to date by hand. The page's own consistency checks still apply.
 */
export async function syncGoldRates(
  { dryRun = false, acceptLargeMove = false } = {}
): Promise<GoldSyncResult> {
  const { url, maxChangePct } = config();
  const html = await fetchPage(url);
  const { rates, evidence } = parseGoldRates(html);
  const gold = await goldTargets(rates);

  let silver999: string | null = null;
  let silverError: string | null = null;
  let silver: Target[] = [];
  try {
    const parsed = parseSilverRate(html);
    silver999 = parsed.perGram999;
    evidence.push(...parsed.evidence);
    silver = await silverTargets(parsed.perGram999);
  } catch (e) {
    if (!(e instanceof GoldFeedError)) throw e;
    silverError = e.message;
  }

  const current = await prisma.metalRate.findMany({
    where: { isCurrent: true, purityId: { in: [...gold.targets, ...silver].map((t) => t.purityId) } },
    select: { purityId: true, ratePerGram: true },
  });
  const currentByPurity = new Map(current.map((r) => [r.purityId, r.ratePerGram.toFixed(2)]));

  /** Split targets into changes and no-ops; throws if a move is over the limit. */
  const planFor = (targets: Target[]) => {
    const changes: Array<Change & { purityId: string }> = [];
    const same: string[] = [];
    for (const t of targets) {
      const from = currentByPurity.get(t.purityId) ?? null;
      if (!acceptLargeMove) checkMove(t.name, from, t.to, maxChangePct);
      if (from === t.to) same.push(t.name);
      else changes.push({ purity: t.name, purityId: t.purityId, from, to: t.to });
    }
    return { changes, same };
  };

  // A refused gold move fails the whole run, as before.
  const goldPlan = planFor(gold.targets);
  // A refused silver move skips silver only.
  let silverPlan: ReturnType<typeof planFor> = { changes: [], same: [] };
  try {
    silverPlan = planFor(silver);
  } catch (e) {
    if (!(e instanceof GoldFeedError)) throw e;
    silverError = e.message;
  }

  const plan = [...goldPlan.changes, ...silverPlan.changes];
  if (!dryRun) {
    const stamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
    for (const step of plan) {
      await applyRateChange(step.purityId, step.to, null, `Auto: ${new URL(url).hostname} (${stamp} IST)`);
    }
  }

  return {
    source: url,
    rates,
    silver999,
    evidence,
    applied: plan.map(({ purity, from, to }) => ({ purity, from, to })),
    unchanged: [...goldPlan.same, ...silverPlan.same],
    missingPurity: gold.missing,
    silverError,
    dryRun,
  };
}
