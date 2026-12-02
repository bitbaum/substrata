/**
 * Every entity in the corpus, projected once and indexed.
 *
 * Adapters live in `./sources`, one file per kind, and produce `Entity`.
 * Nothing else in the app builds an id or an href for a corpus object — search,
 * the assistant, the graph and the profile pages all read this, so they cannot
 * disagree about what exists or what it is called.
 */
import { directoryIndex, indexOf, labelKey, type EntityIndex } from './directory';
import { DERIVED_SOURCES } from './sources/derived';
import type { Entity } from './types';

export { resolveDirectoryEntity, resolveInDirectory } from './directory';

let index: EntityIndex | null = null;

/**
 * Two passes. The directory first; then the derived sources (company stubs),
 * which read the relation graph — and the graph's producers resolve the names
 * they print against the directory. So the directory is installed before the
 * derived pass runs, and a graph built during that pass sees exactly the
 * directory, never a half-built index. A derived entity never displaces a
 * directory one: ids are checked unique by test/entities.test.ts, and labels
 * are first-writer-wins.
 */
function entityIndex(): EntityIndex {
  if (!index) {
    const directory = directoryIndex().all;
    index = indexOf(directory);
    const derived = DERIVED_SOURCES.flatMap((source) => source.build());
    if (derived.length) index = indexOf([...directory, ...derived]);
  }
  return index;
}

/** Every entity, in a stable order. */
export function allEntities(): Entity[] {
  return entityIndex().all;
}

export function entitiesOfKind(kind: Entity['kind']): Entity[] {
  return entityIndex().byKind.get(kind) ?? [];
}

/** Resolve by full id (`company:posco`). Returns undefined rather than throwing: callers render a gap. */
export function resolveEntity(id: string): Entity | undefined {
  return entityIndex().byId.get(id);
}

/** Resolve within a kind, tolerating the name as well as the key, via `aka`. */
export function resolveIn(kind: Entity['kind'], keyOrName: string): Entity | undefined {
  return entityIndex().byLabel.get(`${kind}:${labelKey(keyOrName)}`);
}

/**
 * The entity a page is about, from its path.
 *
 * This is what lets the assistant know what the reader is looking at. Without
 * it, asking "what are the other fields" on a company profile searched the
 * whole corpus and answered "Not in your data", because the question only makes
 * sense next to the page it was asked on.
 */
export function resolveByPath(path: string): Entity | undefined {
  const wanted = path.split('?')[0].split('#')[0].replace(/\/$/, '');
  if (!wanted || wanted === '/') return undefined;
  return entityIndex().all.find((entity) => entity.href.split('?')[0] === wanted);
}

/** What the index holds, for a status page and for the perf guard. */
export function indexStats(): { entities: number; kinds: number; labels: number } {
  const built = entityIndex();
  return { entities: built.all.length, kinds: built.byKind.size, labels: built.byLabel.size };
}
