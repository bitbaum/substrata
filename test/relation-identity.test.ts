import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveEntity } from '../lib/entities/registry';
import { neighbors } from '../lib/graph';
import { allRelations } from '../lib/relations/registry';

test('each canonical relationship resolves from both endpoints with the same evidence', () => {
  const ids = new Set<string>();
  for (const row of allRelations()) {
    const from = resolveEntity(row.from);
    const to = resolveEntity(row.to);
    assert.ok(from && to, `Missing endpoint for ${row.from} → ${row.to}`);
    const forward = neighbors(from.kind, from.key).find(
      (e) =>
        e.kind === row.kind &&
        e.direction === 'forward' &&
        e.to.id === to.key &&
        e.to.kind === to.kind,
    );
    assert.ok(forward);
    assert.ok(!ids.has(forward.relationId), forward.relationId);
    ids.add(forward.relationId);
    const inverse = neighbors(to.kind, to.key).find(
      (e) => e.relationId === forward.relationId && e.direction === 'inverse',
    );
    assert.ok(inverse);
    assert.deepEqual(inverse.to, forward.from);
    assert.deepEqual(inverse.sources, row.sources);
    assert.equal(inverse.evidence, row.evidence);
    assert.equal(inverse.quote, row.quote);
    assert.equal(inverse.scope, row.scope);
  }
});
