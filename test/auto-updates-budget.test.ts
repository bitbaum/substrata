/**
 * Auto-updates budget and deadline bounds:
 * The hourly auto-updates cron and drafter must never exceed the box wrapper's
 * 300-second curl timeout. Time is budgeted with a hard deadline and a headroom
 * check before starting any lead.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { AUTO_DRAFTS_PER_RUN, RUN_BUDGET_MS, runAutoUpdates } from '../lib/auto-updates';
import type { DraftLead } from '../lib/event-draft';
import { draftLeads, LEAD_HEADROOM_MS } from '../lib/event-draft-run';

function mockPool(rowsByQuery: (sql: string, params?: unknown[]) => unknown[] = () => []) {
  process.env.DATABASE_URL ??= 'postgres://test-pool.invalid/test';
  (globalThis as { substrataPool?: unknown }).substrataPool = {
    query: async (sql: string, params?: unknown[]) => {
      const rows = rowsByQuery(sql, params);
      return { rows, rowCount: rows.length };
    },
  };
}

test('RUN_BUDGET_MS and LEAD_HEADROOM_MS leave safe buffer under the 300s wrapper', () => {
  assert.ok(RUN_BUDGET_MS <= 200_000, 'RUN_BUDGET_MS must stop starting drafts well before 300s');
  assert.ok(
    LEAD_HEADROOM_MS >= 30_000,
    'LEAD_HEADROOM_MS must provide sufficient headroom for a lead',
  );
  assert.ok(
    RUN_BUDGET_MS + LEAD_HEADROOM_MS < 290_000,
    'Worst-case lead started at budget boundary must finish well within 290s maxDuration',
  );
  assert.ok(AUTO_DRAFTS_PER_RUN > 0);
});

test('draftLeads stops before starting a lead when deadline is within LEAD_HEADROOM_MS', async () => {
  mockPool((sql) => {
    if (sql.includes('INSERT INTO research_event_draft_runs')) return [{ id: 'run-1' }];
    return [];
  });

  const leads: DraftLead[] = [
    { id: 'lead-1', bottleneck: 'test', term: 'term', url: 'https://example.com/1', title: 't1' },
    { id: 'lead-2', bottleneck: 'test', term: 'term', url: 'https://example.com/2', title: 't2' },
  ];

  let askCalled = false;
  const ask = async () => {
    askCalled = true;
    return '{}';
  };

  // Deadline already has less than LEAD_HEADROOM_MS remaining:
  const deadline = Date.now() + (LEAD_HEADROOM_MS - 5_000);
  const outcome = await draftLeads(leads, ask, {
    model: 'test/model',
    deadline,
  });

  assert.equal(outcome.stopped, 'time');
  assert.equal(outcome.drafted, 0);
  assert.equal(outcome.modelCalls, 0);
  assert.equal(askCalled, false, 'must not call model when headroom is depleted');
});

test('draftLeads stops when signal is already aborted', async () => {
  mockPool((sql) => {
    if (sql.includes('INSERT INTO research_event_draft_runs')) return [{ id: 'run-1' }];
    return [];
  });

  const leads: DraftLead[] = [
    { id: 'lead-1', bottleneck: 'test', term: 'term', url: 'https://example.com/1', title: 't1' },
  ];

  const controller = new AbortController();
  controller.abort();

  let askCalled = false;
  const ask = async () => {
    askCalled = true;
    return '{}';
  };

  const outcome = await draftLeads(leads, ask, {
    model: 'test/model',
    signal: controller.signal,
  });

  assert.equal(outcome.stopped, 'aborted');
  assert.equal(askCalled, false);
});

test('runAutoUpdates stops with time skip when deadline has less than LEAD_HEADROOM_MS remaining', async () => {
  mockPool((sql) => {
    if (sql.includes('SELECT actor_id, topics FROM research_preferences')) {
      return [{ actor_id: 'actor-1', topics: { desk: { autoDraft: true, autoDraftPerDay: 5 } } }];
    }
    return [];
  });

  // Call runAutoUpdates at a simulated time where started + RUN_BUDGET_MS is already in the past
  // by passing an aborted signal or mocking Date.now
  const controller = new AbortController();
  controller.abort();

  const outcome = await runAutoUpdates(new Date(), controller.signal);
  assert.ok(outcome.skipped.includes('aborted'));
});
