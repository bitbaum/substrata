import { runScheduledSweep } from '@/lib/sweep-store';

export const dynamic = 'force-dynamic';
/** Several web calls per node; the box wrapper allows 300s. */
export const maxDuration = 290;

/**
 * The scheduled event sweep.
 *
 * Called by a systemd timer on the box through `/opt/_appcron/run.sh`, which
 * sends `Authorization: Bearer $CRON_SECRET` read from the app's env. That is
 * the fleet's convention, and it is why this is a route rather than a script:
 * the box runs releases, not checkouts.
 *
 * What it does NOT do is touch the corpus. Findings go to a review queue, and
 * a person promotes them in a commit — the site's claim is that a row was read
 * and accepted, and a timer cannot do that. It also means nothing is lost when
 * the next deploy replaces the release directory.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // Unconfigured is not "allowed": an open sweep endpoint spends web and
    // model budget for anyone who finds it.
    console.error('sweep refused: CRON_SECRET is not set in the app environment');
    return Response.json({ error: 'Sweep is not configured.' }, { status: 503 });
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Not authorised.' }, { status: 401 });
  }

  try {
    const outcome = await runScheduledSweep({ signal: request.signal });
    return Response.json({ ok: true, ...outcome });
  } catch (error) {
    // The timer's curl only sees the status, so the journal line says why
    // (2026-11-20: a 503 whose log said only "Error").
    const reason =
      error instanceof Error ? `${error.name}: ${error.message}`.slice(0, 300) : 'unknown error';
    console.error(`sweep failed: ${reason}`);
    return Response.json({ error: 'Sweep failed.', reason }, { status: 503 });
  }
}
