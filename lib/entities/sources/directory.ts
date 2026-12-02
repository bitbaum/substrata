/** The directory sources: hand-profiled kinds. None of them reads the relation graph. */
import type { EntitySource } from './source';

import { source as article } from './article';
import { source as bottleneck } from './bottleneck';
import { source as capital } from './capital';
import { source as company } from './company';
import { source as lab } from './lab';
import { source as country } from './country';
import { source as facility } from './facility';
import { source as learn } from './learn';
import { source as loop } from './loop';
import { source as policy } from './policy';
import { source as science } from './science';
import { source as talent } from './talent';

export const ENTITY_SOURCES: EntitySource[] = [
  science,
  policy,
  talent,
  bottleneck,
  company,
  capital,
  loop,
  facility,
  learn,
  country,
  article,
  lab,
];

/**
 * Sources built AFTER the directory, from what the directory resolves: the
 * company stubs read the relation graph, whose producers resolve names against
 * the directory (lib/entities/registry.ts builds the two passes). A derived
 * source extends a kind the directory already declares; it never adds one.
 */
