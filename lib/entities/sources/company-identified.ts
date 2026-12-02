/**
 * Which universe entries are identified companies. A leaf, so the stubs can
 * ask without importing the universe source, which imports the stubs.
 */
import { universeEntries } from '@/lib/universe/store';
import type { UniverseEntry } from '@/lib/universe/types';
import { participantBySlug } from '../../participants';

/** Admitted tier B entries that are not directory companies. */
export function identifiedEntries(): UniverseEntry[] {
  return universeEntries().filter((e) => e.tier === 'B' && !participantBySlug(e.slug));
}

let slugs: Set<string> | null = null;
export function identifiedSlugs(): Set<string> {
  if (!slugs) slugs = new Set(identifiedEntries().map((e) => e.slug));
  return slugs;
}
