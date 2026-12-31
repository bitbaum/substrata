/**
 * Fresh, late, stale, failing — one rule for every feed, dataset and queue,
 * pure so the page, the health endpoint and the build all agree.
 */
import type { Dataset } from '@/config/substrata-freshness';

export type FreshState = 'fresh' | 'late' | 'stale' | 'failing' | 'demand' | 'off' | 'unknown';

export const STATE_LABEL: Record<FreshState, string> = {
  fresh: 'Fresh',
  late: 'Late',
  stale: 'Stale',
  failing: 'Failing',
  demand: 'On demand',
  off: 'Not scheduled',
  unknown: 'Cannot tell',
};

/** States that make `/api/health/freshness` report not-ok. "Off" is reported, never hidden, but is not an outage. */
export const BAD_STATES: ReadonlySet<FreshState> = new Set(['stale', 'failing']);

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A run may arrive this much after its slot and still be on time: half an interval, at least 20 minutes. */
export function graceHours(everyHours: number): number {
  return Math.max(everyHours * 0.5, 1 / 3);
}

export interface FeedReading {
  lastOk: string | null;
  lastFailure: string | null;
}

/**
 * A scheduled feed's state.
 *
 * Failing when the newest attempt failed (a failure newer than the last good
 * run); otherwise fresh within one interval plus grace, late up to three
 * intervals, stale beyond — or stale outright if it has never completed.
 */
export function feedState(
  reading: FeedReading,
  everyHours: number | null,
  now: Date = new Date(),
): FreshState {
  if (everyHours === null) return 'off';
  const ok = reading.lastOk ? Date.parse(reading.lastOk) : null;
  const failed = reading.lastFailure ? Date.parse(reading.lastFailure) : null;
  if (failed !== null && (ok === null || failed > ok)) return 'failing';
  if (ok === null) return 'stale';
  const ageHours = (now.getTime() - ok) / HOUR;
  if (ageHours <= everyHours + graceHours(everyHours)) return 'fresh';
  if (ageHours <= everyHours * 3) return 'late';
  return 'stale';
}

/** Whole days since a YYYY-MM-DD date, counted in UTC. */
export function ageDays(isoDay: string, now: Date = new Date()): number {
  const then = Date.parse(`${isoDay.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(then)) return Number.POSITIVE_INFINITY;
  const today = Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  return Math.max(0, Math.round((today - then) / DAY));
}

/**
 * A committed dataset's state: fresh for the first three quarters of its
 * allowed age, late ("due") after that, stale once past it — which is also
 * the point where the build fails. A dataset with rows on its `unconfirmed`
 * list is late however recent: those rows were tried, not confirmed.
 */
export function datasetState(
  dataset: Pick<Dataset, 'checkedOn' | 'maxAgeDays' | 'unconfirmed'>,
  now = new Date(),
): FreshState {
  const age = ageDays(dataset.checkedOn, now);
  if (!Number.isFinite(age)) return 'unknown';
  if (age > dataset.maxAgeDays) return 'stale';
  // Rows tried and not confirmed are never "fresh": the dataset needs attention.
  if (age > dataset.maxAgeDays * 0.75 || (dataset.unconfirmed?.length ?? 0) > 0) return 'late';
  return 'fresh';
}

/**
 * A dataset is named in the checks this many days before the build fails on
 * it (test/freshness.test.ts). On 2026-12-29 the claims passed their limit and
 * every pull request turned red with no word before: the date had been
 * running out in plain sight for a month.
 */
export const DUE_WARNING_DAYS = 7;

/** Days until the build fails on a dataset: 1 on its last allowed day, 0 or less once it is stale. */
export function daysUntilStale(
  dataset: Pick<Dataset, 'checkedOn' | 'maxAgeDays'>,
  now = new Date(),
): number {
  return dataset.maxAgeDays + 1 - ageDays(dataset.checkedOn, now);
}

/** The datasets the build will fail on within `withinDays`, soonest first. Stale ones are the gate's, not this list's. */
export function dueSoon<T extends Pick<Dataset, 'checkedOn' | 'maxAgeDays'>>(
  datasets: readonly T[],
  now = new Date(),
  withinDays = DUE_WARNING_DAYS,
): { dataset: T; days: number }[] {
  return datasets
    .map((dataset) => ({ dataset, days: daysUntilStale(dataset, now) }))
    .filter(({ days }) => days >= 1 && days <= withinDays)
    .sort((a, b) => a.days - b.days);
}

/**
 * The review queue, judged on the oldest OPEN lead (expired leads never reach
 * here): late past `lateDays`, stale past `staleDays` — which only a broken
 * expiry or queue can produce, see config/substrata-freshness.ts.
 */
export function queueState(
  oldestOpenFoundAt: string | null,
  { lateDays, staleDays }: { lateDays: number; staleDays: number },
  now = new Date(),
): FreshState {
  if (oldestOpenFoundAt === null) return 'fresh';
  const days = (now.getTime() - Date.parse(oldestOpenFoundAt)) / DAY;
  if (days > staleDays) return 'stale';
  if (days > lateDays) return 'late';
  return 'fresh';
}

/** The worst of several states, for a one-word summary. */
export function worstOf(states: readonly FreshState[]): FreshState {
  const order: FreshState[] = ['failing', 'stale', 'late', 'unknown', 'fresh', 'demand', 'off'];
  return order.find((s) => states.includes(s)) ?? 'fresh';
}
