/**
 * Phone layout: the page scrolls clear of the floating feedback launcher, and
 * every bottom tab label fits its column whole at 320px. There is no browser
 * on the build box, so the rules are held at the source: the CSS that gives
 * the room, and the label widths against the column they must fit.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { MOBILE_TABS } from '../config/site-nav';

const ROOT = join(import.meta.dirname, '..');
const css = (file: string) => readFileSync(join(ROOT, 'app/styles', file), 'utf8');

test('the page keeps its last content clear of the feedback launcher', () => {
  assert.match(
    css('shell.css'),
    /\.shell-page\s*\{[^}]*padding-bottom:\s*calc\(var\(--widget-reserve,\s*0px\)\s*\+\s*0\.5rem\)/,
    '.shell-page must reserve --widget-reserve (the launcher) plus a gap',
  );
  assert.match(
    readFileSync(join(ROOT, 'app/globals.css'), 'utf8'),
    /max-width:\s*767px\)\s*\{[^}]*--widget-reserve:\s*4rem/,
    'phones reserve room for the 3rem launcher',
  );
});

// Helvetica advance widths, per 1000 em (the first face in --font-sans).
const ADV: Record<string, number> = {
  B: 667,
  o: 556,
  t: 278,
  l: 222,
  e: 556,
  n: 556,
  c: 500,
  k: 500,
  s: 500,
  M: 833,
  a: 556,
  p: 556,
  r: 333,
  m: 833,
  d: 556,
  i: 222,
  N: 722,
  w: 722,
  u: 556,
  h: 556,
  y: 500,
};
const labelPx = (text: string, size: number, tracking: number) =>
  [...text].reduce((w, ch) => w + ((ADV[ch] ?? 600) * size) / 1000 + tracking * size, 0);

test('every bottom tab label fits its column whole at 320px', () => {
  const tabbar = css('shell-overlays.css');
  assert.match(
    tabbar,
    /\.shell-tabbar\s*\{[^}]*padding:\s*0 0 env\(safe-area-inset-bottom/,
    'no side padding',
  );
  const narrow =
    /@media \(max-width: 359px\)\s*\{\s*\.shell-tab span\s*\{\s*letter-spacing:\s*(-[\d.]+)em/.exec(
      tabbar,
    );
  assert.ok(narrow, 'a narrow-phone rule tightens the tab label');
  const tracking = Number(narrow[1]);
  assert.ok(tracking >= -0.05, 'tracking stays readable');
  const column = 320 / 5;
  for (const label of [...MOBILE_TABS.map((t) => t.label), 'More']) {
    const w = labelPx(label, 12, tracking);
    assert.ok(w <= column - 2, `"${label}" is ${w.toFixed(1)}px in a ${column}px column`);
  }
});
