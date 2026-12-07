/**
 * /api/health carries `commit`, the build it answers from: read from the
 * fleet release receipt (public/.well-known/fleet-release.json) or the env.
 * It is informational: a missing or broken receipt is a null and never moves
 * `ok` or the 200/503 rule.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { releaseCommit } from '../lib/release';

const dir = mkdtempSync(path.join(tmpdir(), 'release-'));
const sha = '49ed5fc48f09334dec1e386e68c630e50d403a59';

test('releaseCommit reads the receipt, prefers the env, and is null otherwise', () => {
  const good = path.join(dir, 'good.json');
  writeFileSync(good, JSON.stringify({ repo: 'bitbaum/substrata', commit: sha, createdAt: null }));
  const bad = path.join(dir, 'bad.json');
  writeFileSync(bad, '{ not json');
  const noCommit = path.join(dir, 'none.json');
  writeFileSync(noCommit, JSON.stringify({ repo: 'bitbaum/substrata', commit: 'main' }));

  assert.equal(releaseCommit({}, good), sha);
  assert.equal(releaseCommit({ RELEASE_COMMIT: 'ABCDEF1' }, good), 'abcdef1');
  assert.equal(releaseCommit({ RELEASE_COMMIT: 'not a sha' }, good), sha);
  assert.equal(releaseCommit({}, path.join(dir, 'missing.json')), null);
  assert.equal(releaseCommit({}, bad), null);
  assert.equal(releaseCommit({}, noCommit), null);
});

test('a missing receipt leaves health answering by its own rule', async () => {
  const { GET } = await import('../app/api/health/route');
  const saved = process.env.RELEASE_COMMIT;
  delete process.env.RELEASE_COMMIT;
  try {
    // No receipt in the checkout: commit is null, and ok/status follow their own rule.
    const without = await GET();
    const a = (await without.json()) as { ok: boolean; commit: string | null };
    assert.equal(a.commit, null);
    assert.equal(without.status, a.ok ? 200 : 503);
    // A known commit changes nothing but the commit field.
    process.env.RELEASE_COMMIT = sha;
    const withCommit = await GET();
    const b = (await withCommit.json()) as { ok: boolean; commit: string | null };
    assert.equal(b.commit, sha);
    assert.equal(b.ok, a.ok);
    assert.equal(withCommit.status, without.status);
  } finally {
    if (saved === undefined) delete process.env.RELEASE_COMMIT;
    else process.env.RELEASE_COMMIT = saved;
  }
});
