import Link from '@/components/link';
import { Page, Shell } from '@/components/portal/Shell';
import { resolveEntity } from '@/lib/entities/registry';
import { connectionsOf } from '@/lib/relations/registry';
import { notFound } from 'next/navigation';
import { EntityIndex } from './EntityIndex';
import './tree.css';

export const metadata = { title: 'Connection map' };

export default async function Connections({
  searchParams,
}: {
  searchParams: Promise<{
    entity?: string;
    q?: string;
    kind?: string;
    relation?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  if (!params.entity)
    return (
      <Shell>
        <Page>
          <EntityIndex query={params.q} kind={params.kind} page={params.page} />
        </Page>
      </Shell>
    );
  const entity = resolveEntity(params.entity);
  if (!entity) notFound();
  const edges = connectionsOf(entity.id);
  const relations = [...new Set(edges.map((e) => e.label))].sort();
  const relation = relations.find((r) => r === params.relation);
  const visible = edges.filter((e) => !relation || e.label === relation);
  const pages = Math.max(1, Math.ceil(visible.length / 8));
  const page = Math.max(1, Math.min(pages, Math.floor(Number(params.page)) || 1));
  const url = (id: string, rel?: string, n = 1) =>
    '/connections?' +
    new URLSearchParams({
      entity: id,
      ...(rel && { relation: rel }),
      ...(n > 1 && { page: String(n) }),
    });
  return (
    <Shell>
      <Page>
        <div className="connection-map">
          <nav aria-label="Map navigation">
            <Link href="/connections">All entities</Link>
            <Link href={entity.href}>{entity.name} profile</Link>
          </nav>
          <h1>Connection map</h1>
          <nav aria-label="Filter relationships">
            <Link aria-current={!relation ? 'page' : undefined} href={url(entity.id)}>
              All ({edges.length})
            </Link>
            {relations.map((r) => (
              <Link
                key={r}
                aria-current={relation === r ? 'page' : undefined}
                href={url(entity.id, r)}
              >
                {r}
              </Link>
            ))}
          </nav>
          <div className="connection-tree">
            <div className="connection-root">
              <small>{entity.kind}</small>
              <strong>{entity.name}</strong>
            </div>
            <ul>
              {visible.slice((page - 1) * 8, page * 8).map((edge) => {
                const other = resolveEntity(edge.other);
                if (!other) return null;
                return (
                  <li key={JSON.stringify([edge.other, edge.label, edge.scope, edge.sources])}>
                    <small>
                      {edge.label} → {other.kind}
                    </small>
                    <Link className="connection-node" href={url(other.id)}>
                      {other.name} →
                    </Link>
                    <details>
                      <summary>{edge.evidence} · Evidence</summary>
                      {edge.quote && <blockquote>{edge.quote}</blockquote>}
                      {edge.scope && <p>{edge.scope}</p>}
                      {edge.sources.map((src, i) => (
                        <a key={src} href={src}>
                          Source {i + 1} ↗{' '}
                        </a>
                      ))}
                      {!edge.sources.length && <p>No source attached to this relationship.</p>}
                      <Link href={other.href}>Open profile →</Link>
                    </details>
                  </li>
                );
              })}
            </ul>
          </div>
          {!visible.length && (
            <p>
              No relationships recorded yet. <Link href={entity.href}>Read the profile</Link>
            </p>
          )}
          {pages > 1 && (
            <nav aria-label="Map pages">
              {page > 1 && <Link href={url(entity.id, relation, page - 1)}>← Previous</Link>}
              <span>
                {page} / {pages}
              </span>
              {page < pages && <Link href={url(entity.id, relation, page + 1)}>Next →</Link>}
            </nav>
          )}
        </div>
      </Page>
    </Shell>
  );
}
