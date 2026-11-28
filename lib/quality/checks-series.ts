/**
 * Pure checks on dated numbers: the corpus series (research/series.json) and
 * the official BLS series declared in config.
 */
import { BOTTLENECKS } from '@/lib/bottlenecks';
import { corpusSeries } from '@/lib/series';
import { OFFICIAL_SERIES } from '@/config/substrata-official-series';
import { DATASETS } from '@/config/substrata-freshness';
import { ageDays } from '@/lib/freshness/status';
import { lookedAt } from '@/lib/freshness/unconfirmed';
import { bottleneckHref, seriesHref } from '@/lib/links';
import { HOLD_AT, assessSeries } from '@bitbaum/datakit';
import { judge, type CheckResult } from './types';

const BOTTLENECK_SLUGS = new Set(BOTTLENECKS.map((b) => b.slug));
const WORDS: Record<string, number> = {
  no: 0,
  one: 1,
  two: 2,
  twice: 2,
  three: 3,
  four: 4,
  five: 5,
  fifth: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  double: 2,
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
};
/** Units a quote may state a number in relative to the series ("1.2 billion" for 1,200 million, "45%" for 0.45). */
const SCALES = [1, 1000, 0.001, 1e6, 1e-6, 1e9, 1e-9, 100, 0.01];

/** Every number a sentence states: digits in English or European grouping, and small number words. */
export function numbersIn(quote: string): number[] {
  const out: number[] = [];
  for (const [token] of quote.matchAll(/\d[\d,.]*\d|\d/g)) {
    for (const form of [token.replace(/,/g, ''), token.replace(/\./g, '').replace(',', '.')]) {
      const n = Number(form);
      if (Number.isFinite(n)) out.push(n);
    }
  }
  for (const [word, n] of Object.entries(WORDS)) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(quote)) out.push(n);
  }
  if (/\ba (single|year|month|quarter)\b/i.test(quote)) out.push(1);
  return out;
}

/** Whether the quoted sentence carries the value, to half a percent, in any of the usual scales. */
export function quoteCarries(quote: string, value: number): boolean {
  const tolerance = Math.max(1e-9, Math.abs(value) * 0.005);
  return numbersIn(quote).some((n) => SCALES.some((k) => Math.abs(n * k - value) <= tolerance));
}

/** A point's date as a year with its fraction (2025-03-31 → 2025.25), so periods can be spaced. */
export function yearOf(date: string): number | null {
  const m = /^(\d{4})(?:-Q([1-4])|-(\d{2})(?:-(\d{2}))?)?$/.exec(date);
  if (!m) return null;
  const year = Number(m[1]);
  if (m[2]) return year + (Number(m[2]) - 1) / 4;
  if (m[3]) return year + (Number(m[3]) - 1) / 12 + (m[4] ? (Number(m[4]) - 1) / 365 : 0);
  return year;
}

/**
 * The points the shared checks (@bitbaum/datakit) hold to be almost surely a mistake beside
 * the rest of their own series: a zero where nothing is near zero, a lone opposite sign, a
 * value outside what can be. The same checks Solon applies to every figure it shows.
 */
export function likelyErrors(
  points: readonly { date: string; value: number }[],
): { date: string; value: number; check: string; expected: number | null }[] {
  const dated = points
    .map((p) => ({ p, period: yearOf(p.date) }))
    .filter((d): d is { p: (typeof points)[number]; period: number } => d.period !== null);
  return assessSeries(dated.map((d) => ({ period: d.period, value: d.p.value })))
    .filter((f) => f.likelihood >= HOLD_AT)
    .map((f) => {
      const at = dated.find((d) => d.period === f.period)!;
      return { date: at.p.date, value: f.value, check: f.check, expected: f.expected };
    });
}

export function seriesChecks(now = new Date()): CheckResult[] {
  const series = corpusSeries();
  const points = series.flatMap((s) => s.points.map((p) => ({ s, p, row: `${s.id} ${p.date}` })));
  const declared = DATASETS.find((d) => d.id === 'series-quotes');
  const maxAge = declared?.maxAgeDays ?? 30;
  const unconfirmed = declared?.unconfirmed ?? [];
  const held = new Set([...series, ...OFFICIAL_SERIES].map((s) => s.bottleneck));
  return [
    judge(
      {
        dataset: 'series',
        criterion: 'completeness',
        check: 'series/binding-now-has-number',
        label: 'Every bottleneck binding now has at least one key-number series',
      },
      BOTTLENECKS.filter((b) => b.horizon === 'now'),
      (b) =>
        held.has(b.slug)
          ? null
          : { row: b.name, problem: 'no series', page: bottleneckHref(b.slug) },
    ),
    judge(
      {
        dataset: 'series',
        criterion: 'provenance',
        check: 'series/point-source',
        label: 'Every point has a source URL, a quote, the publisher and the date it was published',
      },
      points,
      ({ s, p, row }) =>
        /^https?:\/\//.test(p.source) && (p.quote ?? '').length > 10 && p.publisher && p.published
          ? null
          : {
              row,
              problem: 'source, quote, publisher or publication date missing',
              link: p.source,
              page: seriesHref(s.id),
            },
    ),
    judge(
      {
        dataset: 'series',
        criterion: 'correctness',
        check: 'series/quote-carries-value',
        label: 'The quoted sentence states the value the point records',
      },
      points,
      ({ s, p, row }) =>
        quoteCarries(p.quote ?? '', p.value)
          ? null
          : {
              row,
              problem: `the quote does not state ${p.value}`,
              link: p.source,
              page: seriesHref(s.id),
            },
    ),
    judge(
      {
        dataset: 'series',
        criterion: 'correctness',
        check: 'series/no-likely-error',
        label:
          'No point is almost surely a mistake beside the rest of its series (@bitbaum/datakit: a zero where nothing is near zero, a lone opposite sign)',
      },
      series.flatMap(
        (
          s,
        ): {
          s: (typeof series)[number];
          error: ReturnType<typeof likelyErrors>[number] | null;
        }[] => {
          if (s.points.length < 3) return [];
          const errors = likelyErrors(s.points);
          return errors.length === 0 ? [{ s, error: null }] : errors.map((error) => ({ s, error }));
        },
      ),
      ({ s, error }) =>
        error === null
          ? null
          : {
              row: `${s.id} ${error.date}`,
              problem: `${error.value} is far from the rest of the series (${error.check}${
                error.expected === null
                  ? ''
                  : `, about ${Number(error.expected.toPrecision(3))} expected`
              })`,
              page: seriesHref(s.id),
            },
    ),
    judge(
      {
        dataset: 'series',
        criterion: 'consistency',
        check: 'series/bottleneck-exists',
        label: 'Every series belongs to a bottleneck that exists',
      },
      series,
      (s) =>
        BOTTLENECK_SLUGS.has(s.bottleneck)
          ? null
          : { row: s.id, problem: `unknown bottleneck ${s.bottleneck}` },
    ),
    judge(
      {
        dataset: 'series',
        criterion: 'freshness',
        check: 'series/quote-checked-recently',
        label: `Each series' quotes were re-read within ${maxAge} days, or tried and listed as unconfirmed`,
      },
      series,
      (s) =>
        ageDays(lookedAt(s.id, s.checkedOn, unconfirmed), now) <= maxAge
          ? null
          : { row: s.id, problem: `last read ${s.checkedOn}`, page: seriesHref(s.id) },
    ),
    judge(
      {
        dataset: 'official-series',
        criterion: 'consistency',
        check: 'official-series/bottleneck-exists',
        label: 'Every official series belongs to a bottleneck that exists',
      },
      OFFICIAL_SERIES,
      (s) =>
        BOTTLENECK_SLUGS.has(s.bottleneck)
          ? null
          : { row: s.id, problem: `unknown bottleneck ${s.bottleneck}` },
    ),
    judge(
      {
        dataset: 'official-series',
        criterion: 'provenance',
        check: 'official-series/agency-id',
        label: 'Every official series names its agency series id, which is its source link',
      },
      OFFICIAL_SERIES,
      (s) =>
        /^[A-Z0-9]{8,}$/.test(s.agencyId)
          ? null
          : { row: s.id, problem: 'agency id is not a BLS series id', page: seriesHref(s.id) },
    ),
  ];
}

/** The public page for an official series id. */
export function blsUrl(agencyId: string): string {
  return `https://data.bls.gov/timeseries/${agencyId}`;
}
