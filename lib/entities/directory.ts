/**
 * The directory index: the hand-profiled entities and nothing derived.
 *
 * The relation graph's producers resolve the names they print against this
 * and only this, so the graph never needs the full registry (which builds the
 * company stubs FROM the graph). Splitting it out is what keeps
 * lib/entities/registry.ts -> sources/derived -> lib/graph from being a loop.
 */
import { ENTITY_SOURCES } from './sources/directory';
import type { Entity, EntityKind } from './types';

/**
 * The corpus, built once and indexed.
 *
 * This is derived from static config, so it cannot change within a process, and
 * rebuilding it per call was costing 22ms — on every call, including every one
 * of the lookups below, which then linear-scanned the result. A single entity
 * lookup cost 19ms. That is invisible at 268 entities and fatal at ten times
 * that: the cost is the rebuild multiplied by the scan, so it grows with the
 * square of the corpus while feeling fine right up until it does not.
 *
 * Built eagerly on first use, then served from maps.
 */
export interface EntityIndex {
  all: Entity[];
  byId: Map<string, Entity>;
  byKind: Map<EntityKind, Entity[]>;
  /** `kind:lowercased name-or-alias-or-key` → entity, for tolerant resolution. */
  byLabel: Map<string, Entity>;
}

/**
 * A label as the index keys it: lower case, with the Turkish dotted and
 * dotless i folded to "i" — "Bakır".toUpperCase().toLowerCase() is "bakir",
 * so without this a yearbook name typed in capitals resolves to nothing.
 */
export function labelKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/\u0307/g, '');
}

export function indexOf(all: Entity[]): EntityIndex {
  const byId = new Map<string, Entity>();
  const byKind = new Map<EntityKind, Entity[]>();
  const byLabel = new Map<string, Entity>();
  for (const entity of all) {
    byId.set(entity.id, entity);
    const kind = byKind.get(entity.kind);
    if (kind) kind.push(entity);
    else byKind.set(entity.kind, [entity]);
    // First writer wins, so a later alias collision cannot silently displace a
    // real key — the entity test holds ids unique, aliases are best effort.
    for (const label of [entity.key, entity.name, ...entity.aka]) {
      const at = `${entity.kind}:${labelKey(label)}`;
      if (!byLabel.has(at)) byLabel.set(at, entity);
    }
  }
  return { all, byId, byKind, byLabel };
}

let directory: EntityIndex | null = null;

/** The directory, built once. */
export function directoryIndex(): EntityIndex {
  if (!directory) directory = indexOf(ENTITY_SOURCES.flatMap((source) => source.build()));
  return directory;
}

/** Resolve within a kind among profiled entities only: a stub or an identified company never answers. */
export function resolveInDirectory(kind: Entity['kind'], keyOrName: string): Entity | undefined {
  return directoryIndex().byLabel.get(`${kind}:${labelKey(keyOrName)}`);
}

/** Resolve by id among profiled entities only. */
export function resolveDirectoryEntity(id: string): Entity | undefined {
  return directoryIndex().byId.get(id);
}
