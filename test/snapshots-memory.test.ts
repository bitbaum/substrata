import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cachedSnapshot,
  resetSnapshots,
  snapshotsInMemory,
  writeSnapshot,
} from '../lib/market-data/snapshots';

test('without a database the process keeps the snapshot itself, so a read still works', async () => {
  const saved = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  resetSnapshots();
  try {
    assert.equal(await writeSnapshot('fundamentals', '1', { n: 1 }), false);
    assert.equal(snapshotsInMemory(), 1);
    let computed = 0;
    const snap = await cachedSnapshot('fundamentals', '1', 60_000, async () => {
      computed += 1;
      return { n: 2 };
    });
    assert.deepEqual(snap?.data, { n: 1 });
    assert.equal(computed, 0, 'a fresh in-process copy is used, not recomputed');
  } finally {
    resetSnapshots();
    if (saved !== undefined) process.env.DATABASE_URL = saved;
  }
});

test('a snapshot written to the database is not also held in the app heap', async () => {
  const saved = process.env.DATABASE_URL;
  const g = globalThis as typeof globalThis & { substrataPool?: unknown };
  const before = g.substrataPool;
  const queries: string[] = [];
  process.env.DATABASE_URL = 'postgres://stub';
  g.substrataPool = {
    query: async (sql: string) => {
      queries.push(sql);
      return { rows: [] };
    },
  };
  resetSnapshots();
  try {
    // An earlier failed write left a copy behind; a successful one drops it.
    delete process.env.DATABASE_URL;
    await writeSnapshot('holders', '2', { a: 1 });
    process.env.DATABASE_URL = 'postgres://stub';
    assert.equal(snapshotsInMemory(), 1);
    assert.equal(await writeSnapshot('holders', '2', { a: 2 }), true);
    assert.equal(await writeSnapshot('fundamentals', '3', { b: 1 }), true);
    assert.equal(snapshotsInMemory(), 0);
    assert.equal(queries.filter((q) => /INSERT INTO research_market_snapshots/.test(q)).length, 2);
  } finally {
    resetSnapshots();
    g.substrataPool = before;
    if (saved === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = saved;
  }
});
