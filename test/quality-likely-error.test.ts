/**
 * The shared checks on a series' own values (@bitbaum/datakit), as Substrata runs them: a point
 * that is almost surely a mistake fails `series/no-likely-error`, and every committed series
 * passes today.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { likelyErrors, seriesChecks, yearOf } from '../lib/quality/checks-series';

test('a date becomes a year with its fraction', () => {
  assert.equal(yearOf('2025'), 2025);
  assert.equal(yearOf('2025-Q3'), 2025.5);
  assert.equal(yearOf('2025-07'), 2025 + 6 / 12);
  assert.equal(yearOf('2025-03-31'), 2025 + 2 / 12 + 30 / 365);
  assert.equal(yearOf('March 2025'), null);
});

test('a price read as 0 among prices near 200 is a likely error', () => {
  const points = [
    ['2024-03-31', 166],
    ['2024-06-30', 176],
    ['2024-09-30', 180],
    ['2024-12-31', 195],
    ['2025-03-31', 190],
    ['2025-06-30', 190],
    ['2025-09-30', 0],
  ].map(([date, value]) => ({ date: date as string, value: value as number }));
  const found = likelyErrors(points);
  assert.equal(found.length, 1);
  assert.equal(found[0]!.date, '2025-09-30');
});

test('the 2018 low of the enrichment price, years from its neighbours, is no error', () => {
  const points = [
    ['2009-04', 163],
    ['2018-08', 34],
    ['2024-03-31', 166],
    ['2024-06-30', 176],
    ['2024-09-30', 180],
    ['2024-12-31', 195],
    ['2025-03-31', 190],
    ['2025-06-30', 190],
    ['2025-09-30', 220],
  ].map(([date, value]) => ({ date: date as string, value: value as number }));
  assert.deepEqual(likelyErrors(points), []);
});

test('every committed series passes', () => {
  const check = seriesChecks().find((c) => c.check === 'series/no-likely-error')!;
  assert.ok(check.checked > 0);
  assert.deepEqual(check.failures, []);
});
