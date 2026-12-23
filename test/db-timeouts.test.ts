import assert from 'node:assert/strict';
import test from 'node:test';
import { QUERY_TIMEOUT_MS, database } from '../lib/db';

test('the research pool gives up on a query that does not answer, well inside the cron curl', async () => {
  const saved = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://nobody@127.0.0.1:1/none';
  const g = globalThis as typeof globalThis & { substrataPool?: unknown };
  const before = g.substrataPool;
  delete g.substrataPool;
  try {
    const pool = database() as unknown as {
      options: { query_timeout?: number; statement_timeout?: number };
      end: () => Promise<void>;
    };
    // The box's run.sh allows 300s; a cron route needs room for several queries.
    assert.ok(QUERY_TIMEOUT_MS <= 90_000, `query timeout too long: ${QUERY_TIMEOUT_MS}`);
    assert.equal(pool.options.query_timeout, QUERY_TIMEOUT_MS);
    assert.ok(
      (pool.options.statement_timeout ?? Infinity) < QUERY_TIMEOUT_MS,
      'the server cancels the statement before the client gives up on it',
    );
    await pool.end();
  } finally {
    g.substrataPool = before;
    if (saved === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = saved;
  }
});
