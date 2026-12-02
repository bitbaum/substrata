/**
 * The derived sources: organisations built from the relation graph and the
 * universe. They read the graph, so the graph must never read them: see
 * lib/entities/directory.ts.
 */
import type { EntitySource } from './source';

import { source as companyStubs } from './company-stubs';
import { source as companyUniverse } from './company-universe';

export const DERIVED_SOURCES: EntitySource[] = [companyUniverse, companyStubs];
