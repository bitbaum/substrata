import Link from '@/components/link';
import { allEntities } from '@/lib/entities/registry';
import { ENTITY_KINDS } from '@/lib/entities/types';
import { connectionsOf } from '@/lib/relations/registry';

export function EntityIndex({
  query = '',
  kind,
  page,
}: {
  query?: string;
  kind?: string;
  page?: string;
}) {
  const entities = allEntities();
  const selected = ENTITY_KINDS.find((k) => k === kind);
  const term = query.trim().toLowerCase();
  const matches = entities
    .filter(
      (e) =>
        (!selected || e.kind === selected) &&
        [e.name, e.id, ...e.aka].some((name) => name.toLowerCase().includes(term)),
    )
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const pages = Math.max(1, Math.ceil(matches.length / 30));
  const current = Math.max(1, Math.min(pages, Math.floor(Number(page)) || 1));
  const href = (n: number) =>
    '/connections?' + new URLSearchParams({ q: query, kind: selected ?? '', page: String(n) });
  return (
    <div className="connection-map">
      <h1>Connection map</h1>
      <form action="/connections" className="flex flex-wrap items-end gap-3">
        <label>
          Find an entity
          <input className="block rounded border p-2" type="search" name="q" defaultValue={query} />
        </label>
        <label>
          Entity type
          <select className="block rounded border p-2" name="kind" defaultValue={selected ?? ''}>
            <option value="">All types</option>
            {ENTITY_KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <button className="rounded border px-4 py-2">Search</button>
      </form>
      <p className="my-4">{matches.length.toLocaleString('en-US')} entities</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {matches.slice((current - 1) * 30, current * 30).map((e) => (
          <li key={e.id}>
            <Link
              className="block rounded-lg border border-subtle p-3 hover:underline"
              href={'/connections?' + new URLSearchParams({ entity: e.id })}
            >
              <strong>{e.name}</strong>
              <small className="block">
                {e.kind} · {connectionsOf(e.id).length} connections
              </small>
            </Link>
          </li>
        ))}
      </ul>
      {!matches.length && <Link href="/connections">Clear filters</Link>}
      {pages > 1 && (
        <nav aria-label="Entity pages">
          {current > 1 && <Link href={href(current - 1)}>← Previous</Link>}
          <span>
            {current} / {pages}
          </span>
          {current < pages && <Link href={href(current + 1)}>Next →</Link>}
        </nav>
      )}
    </div>
  );
}
