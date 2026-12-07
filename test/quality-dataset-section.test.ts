/**
 * /data/quality: the header count says what it counts, and each criterion
 * shows its own denominator beside its score (not only in a tooltip), so
 * "400 rows" is never read against a criterion judged over 2664.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { QUALITY_DATASETS } from '../config/substrata-quality';
import { DatasetSection } from '../components/quality/DatasetSection';
import type { DatasetCard } from '../lib/quality/report';

test('each criterion names its own rows held of rows looked at', () => {
  const card: DatasetCard = {
    dataset: QUALITY_DATASETS[0],
    results: [],
    scores: [
      { criterion: 'provenance', checked: 400, passed: 191, score: 47.75 },
      { criterion: 'completeness', checked: 2664, passed: 1394, score: 52.3 },
      { criterion: 'freshness', checked: 0, passed: 0, score: null },
    ],
    overall: 50,
    counts: {
      rows: 400,
      sourcedPct: 47.75,
      verifiedPct: null,
      verifiedOf: 0,
      stalePct: null,
      brokenLinks: 0,
      blockedLinks: 0,
      uncheckedLinks: 0,
    },
  };
  const html = renderToStaticMarkup(React.createElement(DatasetSection, { card, runs: null }))
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ');
  assert.match(html, /\brows judged for provenance ·/);
  assert.doesNotMatch(html, /Ask rows ·/);
  assert.match(html, /191 of 400 rows held/);
  assert.match(html, /1394 of 2664 rows held/);
  assert.doesNotMatch(html, /0 of 0 rows held/);
});
