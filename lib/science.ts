/**
 * Science pipeline items: which pipeline stage an item is evidence for, and
 * how a source or kind is named on a page. Pure, so the rules are tests rather
 * than impressions of a page.
 *
 * The item shape, the parsers per source, the fetch and the relevance rules
 * are `@bitbaum/sciencekit` (moved there from here, December 2026); the table
 * is `lib/science-store.ts`.
 */
import type { PipelineStage } from '@/config/substrata-pipeline';
import {
  mentions,
  normalise,
  type ScienceItem as KitItem,
  type ScienceSource,
} from '@bitbaum/sciencekit';

export {
  MIN_RELEVANCE,
  SCIENCE_SOURCES,
  normalise,
  relevance,
  snippet,
  titleKey,
  type Institution,
  type ItemKind,
  type Relevance,
  type ScienceSource,
} from '@bitbaum/sciencekit';

export const SOURCE_LABEL: Record<ScienceSource, string> = {
  openalex: 'OpenAlex',
  arxiv: 'arXiv',
  nsf: 'NSF awards',
  openaire: 'OpenAIRE (EU and national funders)',
  doe: 'US DOE, via USAspending',
};

export const KIND_LABEL: Record<KitItem['kind'], string> = {
  paper: 'Paper',
  preprint: 'Preprint',
  grant: 'Grant',
  patent: 'Patent',
};

/**
 * An item as Substrata keeps it: the package's shape without `authors`, which
 * the table has no column for.
 */
export type ScienceItem = Omit<KitItem, 'authors'>;

const LAB = [
  'we demonstrate',
  'we fabricate',
  'we fabricated',
  'fabricated',
  'prototype',
  'proof of concept',
  'experimentally demonstrate',
  'we report a device',
  'test bench',
];
const PILOT = [
  'pilot line',
  'pilot plant',
  'pilot scale',
  'field trial',
  'high volume manufacturing',
  'hvm',
  'production line',
  'demonstration plant',
];

export interface StagePlacement {
  stage: PipelineStage;
  why: string;
}

/**
 * Which stage an item is evidence for. The rule, in order:
 *  - a grant: SBIR/STTR Phase II, an EU Innovation Action or a DOE
 *    demonstration → pilot; Phase I, an EU Research and Innovation Action or
 *    any other DOE award → applied; anything else (NSF, ERC, national
 *    research councils) → fundamental;
 *  - a paper or preprint: pilot words ("pilot line", "field trial", "HVM")
 *    AND an author at a company → pilot; laboratory words ("we fabricate",
 *    "prototype", "test bench") → applied; otherwise fundamental;
 *  - a patent → applied.
 * Never early commercial or at scale: a paper cannot show a product is on sale.
 */
export function placeItem(
  item: Pick<ScienceItem, 'kind' | 'source' | 'title' | 'abstract' | 'programme' | 'institutions'>,
): StagePlacement {
  const text = normalise(`${item.title} ${item.abstract} ${item.programme ?? ''}`);
  const any = (words: string[]) => words.find((w) => mentions(text, w));
  if (item.kind === 'patent') return { stage: 'applied', why: 'A patent claims an invention.' };
  if (item.kind === 'grant') {
    if (/\b(sbir|sttr)\b.*\bphase (ii|2)\b|\bphase (ii|2)\b/.test(text))
      return { stage: 'pilot', why: 'SBIR/STTR Phase II award.' };
    if (/\bhorizon (eic )?ia\b|\binnovation action\b|\bdemonstrat/.test(text))
      return { stage: 'pilot', why: 'Innovation or demonstration award.' };
    if (/\bphase (i|1)\b|\bria\b|\bresearch and innovation action\b/.test(text))
      return { stage: 'applied', why: 'Phase I or research-and-innovation award.' };
    if (item.source === 'doe') return { stage: 'applied', why: 'DOE mission-applied award.' };
    return { stage: 'fundamental', why: 'Research grant.' };
  }
  const pilot = any(PILOT);
  const company = item.institutions.some((i) => i.type === 'company');
  if (pilot && company)
    return { stage: 'pilot', why: `Says "${pilot.trim()}" and has an author at a company.` };
  const lab = any(LAB);
  if (lab) return { stage: 'applied', why: `Says "${lab.trim()}".` };
  return { stage: 'fundamental', why: 'No laboratory or pilot wording.' };
}
