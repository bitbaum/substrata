import { refreshMarketFacts } from '@/lib/market-data/facts-run';
import { fetchAllPrices } from '@/lib/market-data/prices/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 290;

/**
 * Stop starting new price/fact fetches after this long; the box wrapper allows 300s.
 * Stopping at 200s bounds the run well inside the curl timeout so the service
 * never exits with status 28.
 */
export const PRICES_RUN_BUDGET_MS = 200_000;
export const PRICES_PORTION_MS = 140_000;
/**
 * The answer is sent by this time even if work is still stuck (a database call
 * waiting on a lock does not see the abort signal): curl then gets a reason
 * instead of timing out at 300s with status 28.
 */
export const PRICES_HARD_DEADLINE_MS = 240_000;

/**
 * The daily market-data run, called by a systemd timer through
 * `/opt/_appcron/run.sh` with `Authorization: Bearer $CRON_SECRET` — the same
 * gate as /api/cron/series. Daily closes for every seed listing first, then the
 * rest of the tracked universe lines, stalest first, within the time given
 * (research_price_runs), then, in the time left, the EDGAR fundamentals and
 * holders snapshots oldest first (research_market_fact_runs). Requires
 * scripts/db/016-market-data.sql.
 */
/** Why a step threw, for the app journal and the 503 body (the caller holds the secret). */
function why(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown error';
  return `${error.name}: ${error.message}`.slice(0, 300);
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error('market data run refused: CRON_SECRET is not set in the app environment');
    return Response.json({ error: 'Price fetch is not configured.' }, { status: 503 });
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Not authorised.' }, { status: 401 });
  }
  const started = Date.now();
  const runTimeout = AbortSignal.timeout(PRICES_RUN_BUDGET_MS);
  const signal = request.signal ? AbortSignal.any([request.signal, runTimeout]) : runTimeout;
  const pricesTimeout = AbortSignal.timeout(PRICES_PORTION_MS);
  const pricesSignal = AbortSignal.any([signal, pricesTimeout]);
  let phase = 'prices';
  const work = (async () => {
    const prices = await fetchAllPrices(
      {},
      { deadline: started + PRICES_PORTION_MS, signal: pricesSignal },
    );
    phase = 'facts';
    const facts = await refreshMarketFacts({
      deadline: started + PRICES_RUN_BUDGET_MS,
      signal,
    });
    return Response.json({ ok: true, prices, facts });
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hardStop = new Promise<Response>((resolve) => {
    timer = setTimeout(() => {
      console.error(`market data run still in ${phase} at the hard deadline; answering without it`);
      resolve(Response.json({ error: 'Market data run stalled.', phase }, { status: 504 }));
    }, PRICES_HARD_DEADLINE_MS);
  });
  try {
    return await Promise.race([work, hardStop]);
  } catch (error) {
    // Say which half threw and why: the timer's curl only sees the status.
    console.error(`market data run failed at ${phase}: ${why(error)}`);
    return Response.json(
      { error: 'Market data run failed.', phase, reason: why(error) },
      { status: 503 },
    );
  } finally {
    clearTimeout(timer);
    // A late rejection after the hard stop must not become an unhandled one.
    work.catch(() => {});
  }
}
