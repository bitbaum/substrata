import React from 'react';
import Link from '@/components/link';
import { Page, Shell, SectionHeader } from '@/components/portal/Shell';
import { evidenceTotals } from '@/lib/atlas';
import { sourceFreshness } from '@/lib/source-store';
import { freshness } from '@/lib/sweep-queue';
import { ageLabel, reviewQueue } from '@/lib/event-draft-store';
import { EXPIRED_LEADS_HREF, LEAD_EXPIRY_DAYS } from '@/lib/lead-expiry';
import { Figure } from '@/components/portal/Figure';
import { AiSpend } from '@/components/data/AiSpend';
import { spendReport } from '@/lib/ai-budget';
import { AskLatency } from '@/components/data/AskLatency';
import { askLatencyReport } from '@/lib/ask-timing';
import { METHODS, codeHref, methodAnchor, type MethodId } from '@/lib/methods';

export const metadata = { title: 'Data quality and provenance' };

// One database round trip every five minutes rather than one per visit. The
// panel below describes a sweep that runs four times a day, so measuring it to
// within five minutes loses nothing and keeps the page cacheable.
export const revalidate = 300;

export default async function DataPage() {
  const t = evidenceTotals();
  // A failure to read the run record must not take down a page about
  // provenance. Null renders as "we cannot tell you", which is the honest
  // answer and is never the same as "nothing has happened".
  const [sweep, sourcing, queue, spend, latency] = await Promise.all([
    freshness().catch(() => null),
    sourceFreshness().catch(() => null),
    reviewQueue().catch(() => null),
    spendReport().catch(() => null),
    askLatencyReport().catch(() => null),
  ]);
  return (
    <Shell>
      <Page>
        <SectionHeader
          title="Every claim should be checkable"
          lede="See what has a source, what is still a lead, and what is a dated judgement. These counts are computed from the same records used by the atlas and company pages."
          stats={[
            {
              label: 'Producer rows',
              value: <Figure method="producer-rows">{t.producerRows}</Figure>,
            },
            { label: 'Sourced', value: <Figure method="sourced-rows">{t.sourced}</Figure> },
            { label: 'Unverified', value: <Figure method="sourced-rows">{t.unverified}</Figure> },
            {
              label: 'Pages found, unchecked',
              value: sourcing ? (
                <Figure method="sourced-rows">{sourcing.openCandidates}</Figure>
              ) : (
                'not readable now'
              ),
            },
          ]}
        />
        <div className="research-prose">
          <p>
            <Link href="/data/quality">Data quality</Link>: every dataset scored against written
            criteria, with each failing row and its source.{' '}
            <Link href="/data/freshness">Freshness</Link>: when each feed and file was last checked.{' '}
            <Link href="/data/companies">Companies</Link>: the rule that decides which companies are
            covered, and why any name is in or out.
          </p>
          <h2>How fresh is this</h2>
          {/* Two different questions that a single "updated" date conflates: what
              is the newest thing we hold, and when did we last go looking. A
              site that cannot tell them apart reports a quiet week when its
              search backend has been down for a fortnight. */}
          {sweep === null ? (
            <p>
              The sweep&rsquo;s run record could not be read just now, so this page cannot tell you
              when the research engine last looked. That is a failure to measure, not a report that
              nothing has happened.
            </p>
          ) : sweep.lastRunAt === null ? (
            <p>
              The research sweep has no completed run on record. Everything on this site is a
              standing record committed to the repository; nothing here has been checked against the
              web on a schedule yet.
            </p>
          ) : (
            <p>
              The research sweep last completed a run on{' '}
              {sweep.lastRunAt.slice(0, 16).replace('T', ' ')} UTC. It has looked at{' '}
              <Figure method="bottleneck-count">
                {sweep.nodesCovered} of {sweep.nodesTotal}
              </Figure>{' '}
              bottlenecks at least once
              {sweep.blind > 0
                ? `, and could not look at ${sweep.blind} of them the last time it tried`
                : ''}
              . <Figure method="sweep-candidates">{sweep.openCandidates}</Figure> lead
              {sweep.openCandidates === 1 ? '' : 's'} {sweep.openCandidates === 1 ? 'is' : 'are'}{' '}
              waiting to be read by a person;{' '}
              <Figure method="lead-expiry">{sweep.expiredCandidates}</Figure>{' '}
              <Link href={EXPIRED_LEADS_HREF}>expired, never reviewed</Link> — nobody read them
              within {LEAD_EXPIRY_DAYS} days, so they left the queue but were kept.
            </p>
          )}
          {queue && queue.waiting > 0 && (
            <p>
              The oldest open lead was found{' '}
              <Figure method="review-queue">
                {queue.oldestFoundAt ? ageLabel(queue.oldestFoundAt) : 'no time'}
              </Figure>{' '}
              ago. An AI draft is ready for review on{' '}
              <Figure method="review-queue">{queue.draftsReady}</Figure> of them: the date, the line
              and the sentence from the page that carries the claim, checked word for word against
              the page. A draft is unreviewed until a person accepts it.
            </p>
          )}
          <p>
            A lead found by the sweep is not a published record: where a page shows one, it is
            marked not yet checked. The corpus is files in version control, and a row joins it when
            its source is committed or accepted at the review page. That is slower than a feed, on
            purpose: it is the difference between a finding and something merely found.
          </p>
          <h2 id="ai-budget">Who spent the AI budget</h2>
          <AiSpend report={spend} />
          <h2 id="ask-latency">How long Ask takes</h2>
          <AskLatency report={latency} />
          <h2>Three different kinds of evidence</h2>
          <p>
            A sourced producer row links to an accepted primary source. A candidate source has been
            found by the research engine but still needs review. An unverified lead has neither. A
            sourced row establishes the specific claim next to its link; it does not verify the
            whole company profile.
          </p>
          <h2>Judgements are labelled</h2>
          <p>
            The <Figure method="severity">{t.assessments}</Figure> binding assessments sum four
            ordinal judgements, each from zero to three: concentration, substitution, lead time and
            inelasticity. A total of twelve is not a percentage or a probability. The latest
            assessment date in the corpus is {t.latestAssessment}. Stage relief times are
            illustrative estimates chosen by hand, not measured lead-time datasets.
          </p>
          <h2>Dates and reproducibility</h2>
          <p>
            The producer-sourcing engine last completed a run at{' '}
            {sourcing?.lastRunAt?.slice(0, 16).replace('T', ' ') ??
              'a time that cannot be read now'}
            {sourcing?.lastRunAt ? ' UTC' : ''}. Export time tells you when a file was generated,
            not when its claims were verified. The export includes a SHA-256 content digest so you
            can identify an exact dataset and reproduce counts.
          </p>
          <h2 id="methods">How each number is computed</h2>
          <p>
            Every count, share and score on this site is a function of the corpus. A dotted
            underline on a number means you can open it: sourced figures link their source, computed
            ones open the rule below, and estimates say whose they are and when.
          </p>
          <div>
            {(Object.keys(METHODS) as MethodId[]).map((id) => {
              const method = METHODS[id];
              return (
                <div key={id} id={methodAnchor(id)} className="scroll-mt-24">
                  <h3>{method.title}</h3>
                  <div>
                    <p>
                      <strong>Rule:</strong> {method.formula}
                    </p>
                    <p>{method.explanation}</p>
                    <p>
                      Code:{' '}
                      {method.code.map((path, i) => (
                        <React.Fragment key={path}>
                          {i > 0 && ', '}
                          <a href={codeHref(path)} rel="noopener noreferrer">
                            {path}
                          </a>
                        </React.Fragment>
                      ))}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <h2>Correct the record</h2>
          <p>
            Send the claim, a public source, its date, and the proposed correction to{' '}
            <Link href="/chat">Substrata chat</Link>. Contributions enter review; sending a message
            does not turn it into a verified fact.
          </p>
          <h2>Use the data</h2>
          <p>
            <a href="/api/research/export" download>
              Download versioned JSON
            </a>{' '}
            ·{' '}
            <a href="/api/research/export?format=csv" download>
              Download bottlenecks as CSV
            </a>{' '}
            · <Link href="/atlas">Explore the atlas</Link>
          </p>
        </div>
      </Page>
    </Shell>
  );
}
