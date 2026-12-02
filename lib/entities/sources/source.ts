/** What every entity source is: a kind and a builder. A leaf, so any source file can name it. */
import type { Entity, EntityKind } from '../types';

export interface EntitySource {
  kind: EntityKind;
  build(): Entity[];
  /**
   * A kind that may build nothing yet, with the date and the reason
   * (knowledge-system ADR §5: a kind lands before its data). Without it, an
   * empty kind fails test/entities.test.ts.
   */
  allowEmpty?: { since: string; reason: string };
}
