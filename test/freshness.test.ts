/**
 * Nothing stale ships.
 *
 * A committed dataset states when it was last checked. Past the maximum age
 * declared for it in config/substrata-freshness.ts, this test fails — so a
 * file nobody has re-checked cannot keep being deployed as current. The fix
 * is to re-check it (each row names how) and move its date, or, if the
 * declared age was wrong, to change that in the same PR where a person sees it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DATASETS, FEEDS } from '../config/substrata-freshness';
import {
  ageDays,
  datasetState,
  daysUntilStale,
  dueSoon,
  DUE_WARNING_DAYS,
  feedState,
  queueState,
  worstOf,
} from '../lib/freshness/status';
import { failureNote, feedSql } from '../lib/freshness/read';

test('no committed dataset is older than its declared maximum age', () => {
  const now = new Date();
  const stale = DATASETS.filter((d) => datasetState(d, now) === 'stale').map(
    (d) =>
      `${d.file} (${d.label}): checked ${d.checkedOn}, ${ageDays(d.checkedOn, now)} days ago, allowed ${d.maxAgeDays}. Refresh: ${d.refresh}`,
  );
  assert.deepEqual(stale, [], `Stale data would ship:\n  ${stale.join('\n  ')}`);
});

test('a dataset about to pass its limit is named in the checks a week before it turns them red', (t) => {
  // The gate above says nothing until the day it fails, and from that day no
  // pull request can merge. This says it earlier, where a pull request shows
  // it: a warning on the run and on the Checks tab, never a failure.
  for (const { dataset: d, days } of dueSoon(DATASETS)) {
    const line = `${d.file} (${d.label}): checked ${d.checkedOn}, allowed ${d.maxAgeDays} days. In ${days} ${days === 1 ? 'day' : 'days'} every pull request fails on it. Refresh: ${d.refresh}`;
    t.diagnostic(line);
    if (process.env.GITHUB_ACTIONS) console.log(`::warning title=Data due for a re-check::${line}`);
  }
  // The warning can fire: the claims as they stood in December 2026, checked
  // on 28 November with 30 days allowed, red from 29 December.
  const claims = { checkedOn: '2026-11-28', maxAgeDays: 30 };
  const on = (day: string) => new Date(`${day}T12:00:00Z`);
  assert.equal(DUE_WARNING_DAYS, 7);
  assert.deepEqual(dueSoon([claims], on('2026-12-21')), []);
  assert.deepEqual(dueSoon([claims], on('2026-12-22')), [{ dataset: claims, days: 7 }]);
  assert.deepEqual(dueSoon([claims], on('2026-12-28')), [{ dataset: claims, days: 1 }]);
  assert.equal(datasetState(claims, on('2026-12-28')), 'late');
  // From the day it is stale the gate speaks, and this list leaves it alone.
  assert.equal(daysUntilStale(claims, on('2026-12-29')), 0);
  assert.equal(datasetState(claims, on('2026-12-29')), 'stale');
  assert.deepEqual(dueSoon([claims], on('2026-12-29')), []);
  // Soonest first, and a row with no date is the other tests' to refuse.
  const later = { checkedOn: '2026-11-30', maxAgeDays: 30 };
  assert.deepEqual(
    dueSoon([later, claims, { checkedOn: '', maxAgeDays: 30 }], on('2026-12-27')).map(
      (r) => r.days,
    ),
    [2, 4],
  );
});

test('every dataset states a real date and a positive age limit', () => {
  for (const d of DATASETS) {
    assert.match(d.checkedOn, /^\d{4}-\d{2}-\d{2}$/, `${d.id} has no checked date`);
    assert.ok(d.maxAgeDays > 0, `${d.id} allows no age`);
    assert.ok(Date.parse(d.checkedOn) <= Date.now() + 86_400_000, `${d.id} is dated in the future`);
  }
});

test('every committed research file is declared, and every declared file exists', () => {
  // A dataset nobody declared is never judged, so it could ship stale forever;
  // a declared file that was deleted leaves a row judging nothing.
  const root = process.cwd();
  const declared = new Set(DATASETS.map((d) => d.file));
  for (const f of readdirSync(join(root, 'research')).filter((f) => f.endsWith('.json'))) {
    assert.ok(declared.has(`research/${f}`), `research/${f} has no DATASETS row`);
  }
  for (const d of DATASETS) assert.ok(existsSync(join(root, d.file)), `${d.id}: ${d.file} is gone`);
});

test('the stale guard fires on an old file (the gate can fail)', () => {
  const now = new Date('2026-09-25T12:00:00Z');
  assert.equal(datasetState({ checkedOn: '2026-08-01', maxAgeDays: 30 }, now), 'stale');
  assert.equal(datasetState({ checkedOn: '2026-09-01', maxAgeDays: 30 }, now), 'late');
  assert.equal(datasetState({ checkedOn: '2026-09-24', maxAgeDays: 30 }, now), 'fresh');
  assert.equal(datasetState({ checkedOn: '', maxAgeDays: 30 }, now), 'unknown');
});

test('every feed reads a run table that a migration creates', () => {
  const sql = readdirSync(join(process.cwd(), 'scripts/db'))
    .filter((f) => f.endsWith('.sql'))
    .map((f) => readFileSync(join(process.cwd(), 'scripts/db', f), 'utf8'))
    .join('\n');
  for (const feed of FEEDS) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${feed.table} \\(`), feed.table);
    assert.doesNotMatch(feed.failedWhen, /;|--/, `${feed.id}: failedWhen is one condition`);
  }
});

test('a feed is fresh on time, late when a run is missed, stale when many are', () => {
  const now = new Date('2026-09-25T12:00:00Z');
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * 3_600_000).toISOString();
  assert.equal(feedState({ lastOk: at(1.2), lastFailure: null }, 1, now), 'fresh');
  assert.equal(feedState({ lastOk: at(2), lastFailure: null }, 1, now), 'late');
  assert.equal(feedState({ lastOk: at(4), lastFailure: null }, 1, now), 'stale');
  assert.equal(feedState({ lastOk: at(30), lastFailure: null }, 24, now), 'fresh');
  assert.equal(feedState({ lastOk: at(50), lastFailure: null }, 24, now), 'late');
  assert.equal(feedState({ lastOk: null, lastFailure: null }, 24, now), 'stale');
  assert.equal(feedState({ lastOk: null, lastFailure: null }, null, now), 'off');
});

test('a failure newer than the last good run is failing, an older one is history', () => {
  const now = new Date('2026-09-25T12:00:00Z');
  assert.equal(
    feedState({ lastOk: '2026-09-25T10:00:00Z', lastFailure: '2026-09-25T11:00:00Z' }, 1, now),
    'failing',
  );
  assert.equal(
    feedState({ lastOk: '2026-09-25T11:30:00Z', lastFailure: '2026-09-25T09:00:00Z' }, 1, now),
    'fresh',
  );
});

test('the review queue and the summary', () => {
  const now = new Date('2026-09-25T12:00:00Z');
  const limits = { lateDays: 7, staleDays: 31 };
  assert.equal(queueState(null, limits, now), 'fresh');
  assert.equal(queueState('2026-09-23T12:00:00Z', limits, now), 'fresh');
  assert.equal(queueState('2026-09-10T12:00:00Z', limits, now), 'late');
  assert.equal(queueState('2026-08-20T12:00:00Z', limits, now), 'stale');
  assert.equal(worstOf(['fresh', 'late', 'off']), 'late');
  assert.equal(worstOf(['fresh', 'failing', 'stale']), 'failing');
  assert.equal(worstOf(['off']), 'off');
});

test('drafting is reported on demand, never late: it runs only on readers’ own keys', () => {
  const drafts = FEEDS.find((f) => f.id === 'drafts');
  assert.ok(drafts?.onDemand, 'the drafts feed must say it runs on demand');
  assert.equal(drafts.everyHours, null, 'no clock runs drafting, so none may make it late');
  for (const f of FEEDS.filter((f) => f.onDemand)) assert.equal(f.everyHours, null, f.id);
});

test('the machine face /api/health/freshness answers 200 without failing page loads', async () => {
  const { GET } = await import('../app/api/health/freshness/route');
  const response = await GET();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const body = (await response.json()) as {
    ok: boolean;
    state: string;
    checkedAt: string;
    feeds: unknown[];
    datasets: unknown[];
  };
  assert.equal(typeof body.ok, 'boolean');
  assert.equal(typeof body.state, 'string');
  assert.ok(Array.isArray(body.feeds));
  assert.ok(Array.isArray(body.datasets));
});

test('a failing feed says why: its last failed run crashed, or achieved nothing', async () => {
  for (const feed of FEEDS) {
    assert.match(feed.failedMeans, /^In the last failed run, .+\.$/, feed.id);
    assert.equal(failureNote(feed, false), feed.failedMeans);
    assert.match(failureNote(feed, true), /did not finish/);
  }
  // The query itself, against a real Postgres: which kind the last failure was.
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite();
  await db.exec(`CREATE TABLE research_sweep_runs (
    id bigserial PRIMARY KEY, started_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz,
    nodes_swept integer NOT NULL DEFAULT 0, candidates_found integer NOT NULL DEFAULT 0,
    could_not_look integer NOT NULL DEFAULT 0)`);
  // The migration that adds the run's search note, applied as the deploy would.
  await db.exec(
    readFileSync(join(process.cwd(), 'scripts/db/018-search-notes.sql'), 'utf8')
      .replace(/^\s*(BEGIN|COMMIT);\s*$/gm, '')
      .replace(/ALTER TABLE research_source_runs.*$/m, ''),
  );
  const sweep = FEEDS.find((f) => f.id === 'sweep')!;
  const read = async () =>
    (
      await db.query<{
        last_ok: Date | null;
        last_failure: Date | null;
        crashed: boolean | null;
        failure_note: string | null;
      }>(feedSql(sweep))
    ).rows[0];
  assert.equal((await read()).crashed, null);
  // A run in which every search could not look: failed, not crashed.
  await db.exec(`INSERT INTO research_sweep_runs(started_at, finished_at, nodes_swept, could_not_look, search_note)
    VALUES (now() - interval '3 hours', now() - interval '3 hours', 12, 12, 'searxng unreachable')`);
  let row = await read();
  assert.equal(row.crashed, false);
  assert.equal(row.failure_note, 'searxng unreachable');
  assert.ok(row.last_failure && !row.last_ok);
  // A later run that never finished: crashed.
  await db.exec(`INSERT INTO research_sweep_runs(started_at) VALUES (now() - interval '2 hours')`);
  row = await read();
  assert.equal(row.crashed, true);
  await db.close();
});
