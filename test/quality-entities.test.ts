/**
 * The two entity counts on /data/quality, recounted here without the check's
 * own helpers: from the registry, and from the ends of every relation in both
 * maps. Nothing is hard-coded — the figures are whatever today's corpus gives,
 * and the ratchet in test/quality.test.ts holds them from rising.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allEntities } from '../lib/entities/registry';
import { IDENTIFIED_EVIDENCE, STUB_EVIDENCE } from '../lib/entities/types';
import { allRelations as graphRelations, atLeast } from '../lib/graph/index';
import { allRelations as corpusRelations } from '../lib/relations/registry';
import { entityChecks } from '../lib/quality/checks-entities';
import { pureResults } from '../lib/quality/pure';

const results = Object.fromEntries(entityChecks().map((r) => [r.check, r]));

test('unsourced profiles: recounted from the registry', () => {
  const profiles = allEntities().filter(
    (e) => e.evidence !== STUB_EVIDENCE && e.evidence !== IDENTIFIED_EVIDENCE,
  );
  const unsourced = profiles.filter((e) => e.sources.length === 0);
  const r = results['entities/profile-sourced'];
  assert.equal(r.checked, profiles.length);
  assert.equal(r.failures.length, unsourced.length);
  assert.deepEqual(r.failures.map((f) => f.page).sort(), unsourced.map((e) => e.href).sort());
  for (const f of r.failures)
    assert.ok(f.row && f.problem && f.page, 'a failing row has name, problem, link');
});

test('entities without a sourced relationship: recounted from the ends of every relation', () => {
  const reached = new Set<string>();
  for (const c of corpusRelations())
    if (c.sources.length > 0 || c.evidence === 'sourced') reached.add(c.from).add(c.to);
  for (const g of graphRelations())
    if (atLeast(g.grade, 'stated') && g.evidence.some((x) => x.source))
      reached.add(g.from).add(g.to);
  const entities = allEntities();
  const lacking = entities.filter((e) => !reached.has(e.id));
  const r = results['entities/sourced-relationship'];
  assert.equal(r.checked, entities.length);
  assert.equal(r.failures.length, lacking.length);
  assert.deepEqual(r.failures.map((f) => f.page).sort(), lacking.map((e) => e.href).sort());
  for (const f of r.failures)
    assert.ok(f.row && f.problem && f.page, 'a failing row has name, problem, link');
});

test('both checks run with the page and the scheduled run, and carry their definitions', () => {
  for (const id of ['entities/profile-sourced', 'entities/sourced-relationship']) {
    const r = pureResults().find((x) => x.check === id);
    assert.ok(r, `${id} is in pureResults`);
    assert.ok(r.label.length > 40, `${id} states its definition in its label`);
  }
});
