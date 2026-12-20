import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { entitiesOfKind } from '../lib/entities/registry';
import { countryProfile } from '../lib/world/profile';
import { produces } from '../lib/profile/modules/country';

test('a country share stays a share of the world when rendered by the released chart package', () => {
  const entity = entitiesOfKind('country').find((entry) => entry.key === 'ne');
  const data = countryProfile('ne');
  assert.ok(entity && data);
  assert.ok(data.produces.some((row) => row.significant && row.share !== null && row.share > 0));
  assert.ok(data.produces.every((row) => row.share === null || row.share < 1));
  const html = renderToStaticMarkup(React.createElement(produces.Render, { entity, data }));
  // chartkit 0.10 sizes a bar by its ratio (0–1) in --ck-ratio, not an inline width.
  const ratios = [...html.matchAll(/class="ck-bar-fill" style="--ck-ratio:([\d.]+)"/g)].map(
    (match) => Number(match[1]),
  );
  assert.ok(ratios.length > 0, 'the actual country module renders shared bars');
  assert.ok(
    ratios.every((ratio) => ratio > 0 && ratio < 1),
    'a minority share must not look like a monopoly',
  );
  assert.match(html, /<table/);
  assert.match(html, /% of world/);
});
