/**
 * Every feed and committed dataset the site shows, with how often each is
 * supposed to move — the declarations /data/freshness measures against.
 *
 * A date on a page says when something was last true; it cannot say whether
 * that is late. That takes an expectation, and the expectation lives here, in
 * one place, so the page, `/api/health/freshness`, the footer badge and the
 * build (`test/freshness.test.ts`) all judge by the same rule.
 *
 * Cadences match the box timers (`systemctl list-timers 'appcron-substrata-*'`)
 * as installed on 2026-09-25. The sweep's cadence is read from its settings
 * row instead, because a reviewer changes it at /account/settings#sweep.
 */
import claims from '../research/claims.json';
import jobBoards from '../research/job-boards.json';
import learningPaths from '../research/learning-paths.json';
import listings from '../research/listings.json';
import occupations from '../research/occupations.json';
import series from '../research/series.json';
import usgs from '../research/usgs-mcs.json';
import eia from '../research/eia-energy.json';
import wna from '../research/wna-uranium.json';
import oecd from '../research/oecd-export-restrictions.json';
import sanctions from '../research/sanctions.json';
import producers from '../research/usgs-producers.json';
import producerPlaces from '../research/producer-places.json';
import usgsRelations from '../research/usgs-relations.json';
import universe from '../research/universe.json';
import { ASSESSMENTS } from './substrata-assessment';
import { MARKET_SEED_CHECKED_ON } from './market-seed';
import { oldestLookedAt, type Unconfirmed } from '../lib/freshness/unconfirmed';

export type FeedId =
  | 'sweep'
  | 'source'
  | 'filings'
  | 'science'
  | 'series'
  | 'drafts'
  | 'jobs'
  | 'quality'
  | 'prices'
  | 'market-facts';

export interface Feed {
  id: FeedId;
  label: string;
  /** What it fetches, from where. */
  what: string;
  /** Where a reader sees what it brings in. */
  shows: { label: string; href: string };
  table: string;
  /**
   * Hours between scheduled runs, or null when nothing on the box schedules
   * it — which is reported as "not scheduled", never as fresh.
   * `'settings'` reads the sweep's own interval from the database.
   */
  everyHours: number | 'settings' | null;
  /**
   * SQL over one row of `table`: true when a finished run achieved nothing
   * because every look failed. A run with SOME failures still counts as a run;
   * a run that crashed (never finished) is caught separately.
   */
  failedWhen: string;
  /**
   * `failedWhen` in words, as a sentence about the last failed run. Shown
   * beside a failing feed, so "Failing" comes with its reason.
   */
  failedMeans: string;
  /**
   * A text column of the run table that says what the run's searches did
   * (lib/search-note.ts), shown with `failedMeans`. Constant, never input.
   */
  noteColumn?: 'search_note';
  /**
   * Set when the feed runs when a reader asks, not on a clock — then it is
   * reported as "on demand" with this reason, never as late. Drafting is one:
   * it runs only on readers' own AI keys (George, 2026-09-25).
   */
  onDemand?: string;
}

export const FEEDS: readonly Feed[] = [
  {
    id: 'sweep',
    label: 'Research sweep',
    what: 'Web search per bottleneck for news that may tighten or loosen it; finds leads, publishes nothing.',
    shows: { label: 'Leads on the desk and in /review', href: '/review' },
    table: 'research_sweep_runs',
    everyHours: 'settings',
    failedWhen: 'nodes_swept > 0 AND could_not_look >= nodes_swept',
    failedMeans: 'In the last failed run, no search reached a search backend.',
    noteColumn: 'search_note',
  },
  {
    id: 'drafts',
    label: 'Event drafts',
    what: 'Reads sweep leads and drafts an event from each, quote checked against the page — on a reader’s own AI key, never the free AI.',
    shows: { label: 'Unreviewed drafts in /review', href: '/review' },
    table: 'research_event_draft_runs',
    everyHours: null,
    onDemand:
      'Runs when a reader presses “Summarise with AI”, and hourly only for readers who switched on automatic updates — each time on their own key.',
    failedWhen: 'drafted = 0 AND could_not_read > 0',
    failedMeans:
      'In the last failed run, nothing was drafted and at least one page could not be read.',
  },
  {
    id: 'filings',
    label: 'SEC filings',
    what: 'New 8-K, 6-K, 10-Q, 10-K and 20-F filings from SEC EDGAR for every listed holder.',
    shows: { label: 'Filings on the desk and company pages', href: '/for/equities' },
    table: 'research_filing_runs',
    everyHours: 1,
    failedWhen: 'failed > 0 AND failed >= registrants',
    failedMeans: 'In the last failed run, the lookup failed for every registrant.',
  },
  {
    id: 'science',
    label: 'Science feeds',
    what: 'Papers, preprints and grants from OpenAlex, arXiv, NSF, OpenAIRE and USAspending.',
    shows: { label: 'Science pipeline', href: '/science/pipeline' },
    table: 'research_science_runs',
    everyHours: 1,
    failedWhen: 'fetched = 0 AND cardinality(failed) > 0',
    failedMeans: 'In the last failed run, nothing was fetched and at least one source failed.',
  },
  {
    id: 'jobs',
    label: 'Job boards',
    what: 'Open roles from the public Greenhouse, Lever and Ashby boards of directory companies.',
    shows: { label: 'Careers', href: '/careers' },
    table: 'research_job_runs',
    everyHours: 24,
    failedWhen: 'failed > 0 AND failed >= boards',
    failedMeans: 'In the last failed run, every job board failed.',
  },
  {
    id: 'series',
    label: 'Official statistics',
    what: 'Price and output series from the BLS public API.',
    shows: { label: 'Data series', href: '/data/series?origin=official' },
    table: 'research_series_runs',
    everyHours: 24,
    failedWhen: 'failed > 0 AND series = 0',
    failedMeans: 'In the last failed run, no series was read and at least one failed.',
  },
  {
    id: 'prices',
    label: 'Share prices',
    what: 'Daily closes (split-adjusted, end of day) for the listed companies in the market seed, from Yahoo Finance’s chart endpoint.',
    shows: { label: 'Share-price charts in Ask', href: '/chat' },
    table: 'research_price_runs',
    // Daily at :07 past 22 UTC, after the US close (appcron-substrata-prices; docs/INFRASTRUCTURE.md).
    everyHours: 24,
    failedWhen: 'failed > 0 AND tickers = 0',
    failedMeans: 'In the last failed run, no ticker was read and at least one failed.',
  },
  {
    id: 'market-facts',
    label: 'Company financials and holders',
    what: 'XBRL financial statements, proxy ownership tables, Schedules 13G/13D and Forms 4 from SEC EDGAR for the market seed’s SEC filers.',
    shows: { label: 'Financials and holders in Ask', href: '/chat' },
    table: 'research_market_fact_runs',
    // Same run as the prices, in the time left after them.
    everyHours: 24,
    failedWhen: 'looked > 0 AND failed >= looked',
    failedMeans: 'In the last failed run, every lookup failed.',
  },
  {
    id: 'source',
    label: 'Producer sourcing',
    what: 'Searches for a primary source for each unsourced producer row; candidates wait for review.',
    shows: { label: 'Unchecked sources on bottleneck pages and in /review', href: '/review' },
    table: 'research_source_runs',
    // Every six hours at :52 (appcron-substrata-source, loki install-app-crons.sh).
    everyHours: 6,
    failedWhen: 'rows_examined > 0 AND could_not_look >= rows_examined',
    failedMeans: 'In the last failed run, no search reached a search backend.',
    noteColumn: 'search_note',
  },
  {
    id: 'quality',
    label: 'Data-quality checks',
    what: 'Re-opens a rotating slice of source links, quotes, tickers (SEC, OpenFIGI) and USGS table rows, and scores every dataset. No AI.',
    shows: { label: 'Data quality', href: '/data/quality' },
    table: 'research_quality_runs',
    // Every six hours at :41 (appcron-substrata-quality, loki install-app-crons.sh).
    everyHours: 6,
    failedWhen: 'looked > 0 AND failed >= looked',
    failedMeans: 'In the last failed run, every lookup failed.',
  },
];

export interface Dataset {
  id: string;
  label: string;
  file: string;
  /** How it is refreshed, as a command or a person's job. */
  refresh: string;
  /** The date the file says it was last checked, YYYY-MM-DD. */
  checkedOn: string;
  /** Past this, the build fails: a committed file this old is not shown as current. */
  maxAgeDays: number;
  /** Rows tried and not confirmed (lib/freshness/unconfirmed.ts): shown, never counted as fresh. */
  unconfirmed?: readonly Unconfirmed[];
}

const day = (iso: string | null | undefined) => (iso ?? '').slice(0, 10);
const oldest = (dates: readonly string[]) => [...dates].sort()[0] ?? '';
const boardRows = Object.entries(jobBoards.companies).map(([id, r]) => ({ id, ...r }));

export const DATASETS: readonly Dataset[] = [
  {
    id: 'universe',
    label: 'Company universe evidence (fund holdings, EDGAR, GLEIF, Wikidata)',
    file: 'research/universe.json',
    refresh: 'pnpm exec tsx scripts/research/universe.ts',
    checkedOn: day(universe.readOn),
    // Monthly (config/universe-themes.ts REFRESH); a fund row also ages out on its own clock.
    maxAgeDays: 45,
  },
  {
    id: 'listings',
    label: 'Tickers and listings',
    file: 'research/listings.json',
    // The full search (~70 min): --revalidate re-applies the rule to stored rows
    // without searching again, so it moves no row's date.
    refresh: 'pnpm run research:listings',
    checkedOn: day(listings.checkedOn),
    maxAgeDays: 30,
  },
  {
    id: 'series-quotes',
    label: 'Series read from sources (oldest quote check)',
    file: 'research/series.json',
    refresh: 'pnpm tsx scripts/research/check-series.ts --write (dates only what it found)',
    checkedOn: oldestLookedAt(series.series, series.unconfirmed),
    unconfirmed: series.unconfirmed,
    maxAgeDays: 30,
  },
  {
    id: 'market-seed',
    label: 'Market tickers and SEC ids (seed until the company universe lands)',
    file: 'config/market-seed.ts',
    refresh:
      'Re-check each listing against SEC company_tickers.json and the price source; update MARKET_SEED_CHECKED_ON',
    checkedOn: MARKET_SEED_CHECKED_ON,
    maxAgeDays: 90,
  },
  {
    id: 'claims',
    label: 'Claims checked against series',
    file: 'research/claims.json',
    refresh: 'pnpm tsx scripts/research/check-claims.ts --write (after the series)',
    checkedOn: day(claims.checkedOn),
    maxAgeDays: 30,
  },
  {
    id: 'job-boards',
    label: 'Which board each company hires on',
    file: 'research/job-boards.json',
    refresh: 'pnpm tsx scripts/research/check-job-boards.ts --write (dates what held)',
    checkedOn: oldestLookedAt(boardRows, jobBoards.unconfirmed),
    unconfirmed: jobBoards.unconfirmed,
    maxAgeDays: 30,
  },
  {
    id: 'assessments',
    label: 'Binding assessments (oldest judgement)',
    file: 'config/substrata-assessment.ts',
    refresh: 'Re-judge each bottleneck and update its judgedOn',
    checkedOn: oldest(ASSESSMENTS.map((a) => a.judgedOn)),
    maxAgeDays: 90,
  },
  {
    id: 'learning-paths',
    label: 'Training and learning paths (oldest check)',
    file: 'research/learning-paths.json',
    refresh: 'Re-open each provider page and update checkedOn',
    checkedOn: oldest(learningPaths.paths.map((p) => p.checkedOn)),
    maxAgeDays: 90,
  },
  {
    id: 'occupations',
    label: 'Occupations (O*NET, ESCO)',
    file: 'research/occupations.json',
    refresh: 'pnpm run research:occupations (O*NET publishes yearly)',
    checkedOn: day(occupations.generatedOn),
    maxAgeDays: 365,
  },
  {
    id: 'usgs-mcs',
    label: 'World production and reserves (USGS MCS)',
    file: 'research/usgs-mcs.json',
    // USGS publishes a new edition every February; bump EDITION_YEAR and re-run.
    refresh: 'pnpm run research:usgs (new edition each February)',
    checkedOn: day(usgs.retrieved),
    maxAgeDays: 400,
  },
  {
    id: 'eia-energy',
    label: 'Oil, gas, coal and hydro by country (EIA)',
    file: 'research/eia-energy.json',
    refresh: 'pnpm run research:eia',
    checkedOn: day(eia.retrieved),
    maxAgeDays: 120,
  },
  {
    id: 'wna-uranium',
    label: 'Uranium mined by country (World Nuclear Association)',
    file: 'research/wna-uranium.json',
    // WNA updates the page as each year's figures settle, usually by mid-year.
    refresh: 'pnpm run research:uranium',
    checkedOn: day(wna.retrieved),
    maxAgeDays: 400,
  },
  {
    id: 'usgs-producers',
    label: 'Producers per country (USGS Minerals Yearbook)',
    file: 'research/usgs-producers.json',
    refresh: 'pnpm run research:producers (new country chapters through the year)',
    checkedOn: day(producers.retrieved),
    maxAgeDays: 400,
  },
  {
    id: 'usgs-relations',
    label: 'Operators and owners parsed from the USGS producer tables',
    file: 'research/usgs-relations.json',
    refresh: 'pnpm run research:usgs-relations (after research:producers)',
    checkedOn: day(usgsRelations.readOn),
    maxAgeDays: 400,
  },
  {
    id: 'derived-relations',
    label: 'Relations proposed by inference rules (derived and leads, never counted)',
    file: 'research/derived-relations.json',
    refresh: 'pnpm run research:derived-relations (after research:usgs-relations)',
    // Generated from the USGS relations, so as fresh as they are.
    checkedOn: day(usgsRelations.readOn),
    maxAgeDays: 400,
  },
  {
    id: 'producer-places',
    label: 'Producer sites on the globe (USGS rows placed with GeoNames)',
    file: 'research/producer-places.json',
    refresh: 'pnpm run research:producer-places (after research:producers)',
    checkedOn: day(producerPlaces.retrieved),
    maxAgeDays: 400,
  },
  {
    id: 'oecd-export-restrictions',
    label: 'Export restrictions (OECD inventory)',
    file: 'research/oecd-export-restrictions.json',
    refresh: 'pnpm run research:restrictions (OECD adds a data year annually)',
    checkedOn: day(oecd.retrieved),
    maxAgeDays: 400,
  },
  {
    id: 'sanctions',
    label: 'Sanctions regimes (EU Sanctions Map, OFAC)',
    file: 'research/sanctions.json',
    // Regimes are amended every few weeks; a file older than this is not shown as current.
    refresh: 'pnpm run research:sanctions',
    checkedOn: day(sanctions.retrieved),
    maxAgeDays: 60,
  },
];

/**
 * The review queue's thresholds live with the lead expiry they depend on:
 * REVIEW_QUEUE_LATE_DAYS and REVIEW_QUEUE_STALE_DAYS in lib/lead-expiry.ts.
 */
