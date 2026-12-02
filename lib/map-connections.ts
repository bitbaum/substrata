import { resolveEntity } from './entities/registry';
import type { EntityId } from './entities/types';
import { relationsFrom, relationsTo, type Relation } from './graph/index';
import { connectionsOf } from './relations/registry';

const labels = {
  owns: ['owns', 'owned by'],
  operates: ['operates', 'operated by'],
  buys_from: ['buys from', 'sells to'],
  ships_to: ['ships to', 'receives shipments from'],
} as const;
export function mapConnections(id: EntityId) {
  function researchEdge(row: Relation, outgoing: boolean) {
    const other = outgoing ? row.to : row.from;
    if (!(row.type in labels) || !resolveEntity(other)) return [];
    const pair = labels[row.type as keyof typeof labels];
    return [
      {
        relationId: row.id,
        other,
        label: pair[outgoing ? 0 : 1],
        evidence: row.grade,
        sources: [...new Set(row.evidence.map((e) => e.source))],
        quote: undefined,
        scope: [
          row.asOf,
          row.share && `${row.share.value}% stake`,
          row.volume &&
            `${row.volume.value} ${row.volume.unit} · ${row.volume.commodity ?? ''} ${row.volume.period}`,
        ]
          .filter(Boolean)
          .join(' · '),
      },
    ];
  }
  const filter = { minGrade: 'stated' } as const;
  return [
    ...connectionsOf(id),
    ...relationsFrom(id, filter).flatMap((row) => researchEdge(row, true)),
    ...relationsTo(id, filter).flatMap((row) => researchEdge(row, false)),
  ];
}
