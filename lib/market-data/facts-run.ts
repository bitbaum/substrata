/**
 * The cron's second half: refresh the EDGAR snapshots (fundamentals, holders)
 * of every seed company that files with the SEC, within a deadline, one run
 * row in research_market_fact_runs. A snapshot younger than 20 hours is left
 * alone, so a run that ran out of time picks up where it stopped next day.
 */
import { database } from '@/lib/db';
import { trackedListings } from './company';
import { fundamentals } from './fundamentals/read';
import { holders } from './holders/read';

const FRESH_MS = 20 * 60 * 60 * 1000;

export interface FactsRun {
  looked: number;
  stored: number;
  failed: number;
}

export async function refreshMarketFacts(opts: {
  deadline: number;
  signal?: AbortSignal;
}): Promise<FactsRun> {
  const db = database();
  const run = await db.query<{ id: string }>(
    'INSERT INTO research_market_fact_runs DEFAULT VALUES RETURNING id',
  );
  const out: FactsRun = { looked: 0, stored: 0, failed: 0 };
  // Seed first, then the universe's SEC filers, in the order they were tracked;
  // a snapshot younger than FRESH_MS is skipped by the readers, so a run that
  // ran out of time continues where it stopped.
  for (const c of trackedListings().filter((x) => x.cik)) {
    if (opts.signal?.aborted) break;
    if (Date.now() > opts.deadline) break;
    const remainingMs = Math.max(0, opts.deadline - Date.now());
    if (remainingMs < 5_000) break;
    out.looked += 1;
    const timeoutSignal = AbortSignal.timeout(remainingMs);
    const companySignal = opts.signal
      ? AbortSignal.any([opts.signal, timeoutSignal])
      : timeoutSignal;
    const reqDeps = { signal: companySignal, timeoutMs: Math.min(15_000, remainingMs) };
    // One read at a time, never both at once: the company-facts JSON (up to
    // 16 MB, parsed whole) and the proxy statement (a multi-MB HTML page parsed
    // into a DOM) held together can push the app past its 1 GB unit cap; the
    // kernel then kills it mid-run and the timer's curl gets an empty reply (52).
    const f = await fundamentals(c, reqDeps, FRESH_MS);
    const h = companySignal.aborted
      ? ({ unavailable: true, reason: 'could not be read: the run ran out of time' } as const)
      : await holders(c, reqDeps, FRESH_MS);
    // A typed "not available" (no XBRL at the SEC) is a stored answer, not a failure.
    const failed = [f, h].filter((x) => 'unavailable' in x && /could not be read/.test(x.reason));
    if (failed.length) out.failed += 1;
    else out.stored += 1;
  }
  await db.query(
    `UPDATE research_market_fact_runs SET finished_at = now(), looked = $2, stored = $3, failed = $4
      WHERE id = $1`,
    [run.rows[0].id, out.looked, out.stored, out.failed],
  );
  return out;
}
