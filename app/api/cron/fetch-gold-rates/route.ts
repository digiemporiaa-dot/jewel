import { NextResponse } from 'next/server';
import { isAuthorizedCron } from '@/lib/cron';
import { runJob } from '@/lib/system/jobs';
import { syncGoldRates, SilverSkippedError } from '@/lib/pricing/gold-feed-sync';
import { GoldFeedError } from '@/lib/pricing/gold-feed';
import { expireRateTicker } from '@/lib/rates/ticker-settings';
import { syncCatalogueToMerchant, type SyncOutcome } from '@/lib/merchant/sync';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * Import the 24K / 22K / 18K gold rates and the fine-silver rate from the
 * configured rate page and reprice the catalogue. Silver purities are priced
 * from the 999 rate by their fineness (925 silver = 999 rate × 0.925). Meant
 * to run every 30 minutes; a run that finds the same rates changes nothing.
 * Protected by CRON_SECRET.
 *
 * `?dryRun=1` reads and checks the page and reports what it would change,
 * without writing anything and without counting as a run.
 * `?acceptLargeMove=1` lifts the move limit for one run. Use it by hand
 * only, after checking the rate on the page, e.g. when the stored rate is stale.
 */
async function handler(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const params = new URL(request.url).searchParams;
  const dryRun = params.get('dryRun') === '1';
  const acceptLargeMove = params.get('acceptLargeMove') === '1';

  try {
    const result = dryRun
      ? await syncGoldRates({ dryRun: true, acceptLargeMove })
      : await runJob('fetch-gold-rates', async () => {
          const r = await syncGoldRates({ acceptLargeMove });
          // Gold is already saved; failing the job is what makes a silver
          // problem show under System health instead of passing quietly.
          if (r.silverError) throw new SilverSkippedError(r);
          return r;
        });
    // The header rate strip is cached by tag; without this it kept showing
    // yesterday's rates after the catalogue had already been repriced.
    if (!result.dryRun && result.applied.length) {
      expireRateTicker();
      return NextResponse.json({ ok: true, ...result, merchant: await pushToMerchant() });
    }
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof SilverSkippedError) {
      const merchant = e.result.applied.length ? (expireRateTicker(), await pushToMerchant()) : undefined;
      console.error('[cron] fetch-gold-rates', e.message);
      return NextResponse.json({ ok: false, error: e.message, ...e.result, merchant }, { status: 422 });
    }
    if (e instanceof GoldFeedError) {
      console.error('[cron] fetch-gold-rates refused', e.message);
      return NextResponse.json({ ok: false, error: e.message }, { status: 422 });
    }
    console.error('[cron] fetch-gold-rates failed', e);
    return NextResponse.json({ ok: false, error: 'Gold rate import failed' }, { status: 500 });
  }
}

/**
 * Send the new prices to Merchant Center straight away.
 *
 * Rates now change through the day, but the catalogue was pushed only by the
 * nightly reprice, so Shopping quoted the morning's price against a page that
 * had moved on — the "price mismatch" that gets items disapproved. Bounded and
 * never thrown: the rates are already saved, and a slow Google must not turn a
 * good import into a failed one. Without Merchant Center credentials it reports
 * "skipped" and costs nothing.
 */
async function pushToMerchant(): Promise<SyncOutcome> {
  try {
    return await syncCatalogueToMerchant(25_000);
  } catch (e) {
    console.error('[cron] fetch-gold-rates: merchant sync failed', e);
    return { state: 'skipped', reason: 'merchant sync failed — see server log' };
  }
}

export const GET = handler;
export const POST = handler;
