/**
 * The relation graph and the entity registry must not import each other at
 * runtime. The registry's derived sources (company stubs, the universe) read
 * the graph; the graph's producers read the directory
 * (lib/entities/directory.ts), never the registry. A cycle there made module
 * evaluation order decide whether a binding was defined.
 *
 * Walks static value imports from the files below, through everything they
 * reach, and fails when one of them sits in a cycle. `import type` is erased
 * at build time and is not an edge.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

const ROOT = resolve(import.meta.dirname, '..');

function walk(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const rel = `${dir}/${name}`;
    return statSync(join(ROOT, rel)).isDirectory() ? walk(rel) : [rel];
  });
}

const SCOPE = [
  'lib/map-connections.ts',
  'lib/entities/registry.ts',
  ...walk('lib/graph').filter((f) => f.endsWith('.ts')),
  ...walk('lib/entities/sources').filter((f) => /\/company-[^/]*\.ts$/.test(f)),
];

const EDGE =
  /(?:^|\n)\s*(import|export)\s+(type\s+)?([^'";]*?)\bfrom\s+['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g;

/** The value imports of one file: skips `import type` and `{ type A }`-only lists. */
export function valueImports(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\n)\s*\/\/[^\n]*/g, '$1');
  const out: string[] = [];
  for (const m of code.matchAll(EDGE)) {
    if (m[5]) out.push(m[5]);
    else if (!m[2]) {
      const names = m[3]
        .replace(/[{}]/g, '')
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean);
      const allType = names.length > 0 && names.every((n) => n.startsWith('type '));
      if (!allType) out.push(m[4]);
    }
  }
  return out;
}

function resolveFile(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = spec.slice(2);
  else if (spec.startsWith('.')) base = join(from, '..', spec).replace(/\\/g, '/');
  else return null;
  base = base.replace(/^\.\//, '');
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`])
    if (existsSync(join(ROOT, c)) && statSync(join(ROOT, c)).isFile()) return c;
  return null;
}

const edges = new Map<string, string[]>();
function edgesOf(file: string): string[] {
  let e = edges.get(file);
  if (!e) {
    e = file.endsWith('.json')
      ? []
      : valueImports(readFileSync(join(ROOT, file), 'utf8'))
          .map((s) => resolveFile(file, s))
          .filter((f): f is string => f !== null);
    edges.set(file, e);
  }
  return e;
}

/** A cycle through `start`, as a path, or null. */
function cycleThrough(start: string): string[] | null {
  const seen = new Set<string>();
  const stack: string[] = [];
  const visit = (file: string): string[] | null => {
    for (const next of edgesOf(file)) {
      if (next === start) return [...stack, file, start];
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(file);
      const found = visit(next);
      stack.pop();
      if (found) return found;
    }
    return null;
  };
  return visit(start);
}

test('the walker skips type-only imports and sees multi-line value imports', () => {
  const src = [
    "import type { A } from './a';",
    "import { type B } from './b';",
    "import {\n  c,\n  type D,\n} from './c';",
    "export { e } from './e';",
    "export type { F } from './f';",
    "import './side';",
    "// import { g } from './g';",
  ].join('\n');
  assert.deepEqual(valueImports(src), ['./c', './e', './side']);
});

test('the scope is found', () => {
  assert.ok(SCOPE.includes('lib/graph/store.ts'));
  assert.ok(SCOPE.includes('lib/entities/sources/company-stubs.ts'));
  assert.ok(SCOPE.includes('lib/entities/sources/company-universe.ts'));
});

test('no value-import cycle runs through the graph, the registry or the company sources', () => {
  for (const file of SCOPE) {
    const cycle = cycleThrough(file);
    assert.equal(cycle, null, `import cycle: ${cycle?.join(' -> ')}`);
  }
});

test('the company sources do not import the graph barrel', () => {
  for (const file of SCOPE.filter((f) => f.includes('/company-')))
    for (const spec of valueImports(readFileSync(join(ROOT, file), 'utf8')))
      assert.notEqual(
        resolveFile(file, spec),
        'lib/graph/index.ts',
        `${file} imports the graph barrel`,
      );
});
