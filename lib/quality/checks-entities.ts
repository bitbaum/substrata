/**
 * Pure checks on the entity registry: which profiles cite no source, and which
 * entities no sourced relationship reaches. Both recount from the registry and
 * the two relation maps on every run, so the figures on /data/quality are
 * never typed in.
 */
import { allEntities } from '@/lib/entities/registry';
import { isIdentified, isStub, type Entity } from '@/lib/entities/types';
import { relationsFrom, relationsTo } from '@/lib/graph/index';
import { connectionsOf } from '@/lib/relations/registry';
import { judge, type CheckResult } from './types';

/** A profile: a directory entity that is neither a stub nor identified-only. */
export function isProfile(e: Pick<Entity, 'evidence'>): boolean {
  return !isStub(e) && !isIdentified(e);
}

/** True when the entity has at least one relationship that carries a source, in either map. */
export function hasSourcedRelationship(e: Pick<Entity, 'id'>): boolean {
  if (connectionsOf(e.id).some((c) => c.sources.length > 0 || c.evidence === 'sourced'))
    return true;
  const stated = { minGrade: 'stated' } as const;
  const sourced = (r: { evidence: { source: string }[] }) => r.evidence.some((x) => x.source);
  return relationsFrom(e.id, stated).some(sourced) || relationsTo(e.id, stated).some(sourced);
}

export function entityChecks(): CheckResult[] {
  const entities = allEntities();
  return [
    judge(
      {
        dataset: 'entities',
        criterion: 'provenance',
        check: 'entities/profile-sourced',
        label:
          'Every profile (a directory entity that is not a stub or identified-only) lists at least one source',
      },
      entities.filter(isProfile),
      (e) =>
        e.sources.length > 0
          ? null
          : { row: e.name, problem: 'profile with no source', page: e.href },
    ),
    judge(
      {
        dataset: 'entities',
        criterion: 'completeness',
        check: 'entities/sourced-relationship',
        label:
          'Every entity has at least one sourced relationship (connection index or graph, stated or better)',
      },
      entities,
      (e) =>
        hasSourcedRelationship(e)
          ? null
          : { row: e.name, problem: 'no sourced relationship to anything', page: e.href },
    ),
  ];
}
