import { NextResponse } from 'next/server';
import { isAuthorizedCron } from '@/lib/cron';
import { runJob } from '@/lib/system/jobs';
import { syncGoldRates } from '@/lib/pricing/gold-feed-sync';
import { GoldFeedError } from '@/lib/pricing/gold-feed';
import { expireRateTicker } from '@/lib/rates/ticker-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * Import today's 24K / 22K / 18K gold rates from the configured rate page and
 * reprice the catalogue. Meant to run every 30 minutes; a run that finds the
 * same rates changes nothing. Protected by
 * CRON_SECRET.
 *
 * `?dryRun=1` reads and checks the page and reports what it would change,
 * without writing anything and without counting as a run.
 * `?acceptLargeMove=1` lifts the day-on-day limit for one run. Use it by hand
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
      : await runJob('fetch-gold-rates', () => syncGoldRates({ acceptLargeMove }));
    // The header rate strip is cached by tag; without this it kept showing
    // yesterday's rates after the catalogue had already been repriced.
    if (!result.dryRun && result.applied.length) expireRateTicker();
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof GoldFeedError) {
      console.error('[cron] fetch-gold-rates refused', e.message);
      return NextResponse.json({ ok: false, error: e.message }, { status: 422 });
    }
    console.error('[cron] fetch-gold-rates failed', e);
    return NextResponse.json({ ok: false, error: 'Gold rate import failed' }, { status: 500 });
  }
}

export const GET = handler;
export const POST = handler;
