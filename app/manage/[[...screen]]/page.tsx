import { notFound } from 'next/navigation';
import { defineBackOffice, prepared, screenOf, type Provider } from '@bitbaum/adminkit';
import { numbersScreen, usageReport } from '@bitbaum/adminkit/numbers';
import { Numbers } from '@bitbaum/adminkit/numbers/react';
import { backOfficePage } from '@bitbaum/adminkit/react';
import { freeChain, usableChain } from '@bitbaum/ai-kit';

import Link from '@/components/link';
import { Page, Shell } from '@/components/portal/Shell';
import { mailConfigured } from '@/lib/auth';
import { portalTotals } from '@/lib/bottlenecks';
import { accountsDatabase, database } from '@/lib/db';
import { reviewQueue } from '@/lib/event-draft-store';
import { access, caller, signedIn } from '@/lib/manage/access';
import { accounts, aiThisMonth, asking, thumbsDown } from '@/lib/manage/data';
import { usageFacts } from '@/lib/manage/usage';
import { SITE } from '@/lib/site';
import { invite, remove, revoke } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Manage', robots: { index: false, follow: false } };

const office = defineBackOffice({ product: SITE.name, screens: [numbersScreen(SITE.name)] });
const BASE = '/manage';
const query = (text: string, params?: unknown[]) => database().query(text, params);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Events a model drafted from the news, for a person to accept or reject. */
const drafts: Provider = async () => {
  const queue = await reviewQueue();
  if (queue.waiting === 0) return [];
  return [
    {
      id: 'review',
      area: 'growth',
      urgency: 'soon',
      title: `${plural(queue.waiting, 'lead')} from the news to check.`,
      detail: `${plural(queue.draftsReady, 'event')} already drafted, each with its quote and source.`,
      act: { label: 'Review them', href: '/review' },
      since: queue.oldestFoundAt ? new Date(queue.oldestFoundAt).toISOString() : undefined,
    },
  ];
};

const failing: Provider = async () => {
  const { day } = await asking(query);
  if (day.failed <= day.answered) return [];
  return [
    {
      id: 'health:ask',
      area: 'health',
      urgency: 'now',
      title: 'Most questions to Ask failed in the last day.',
      act: { label: 'See what works', href: 'health' },
    },
  ];
};

/** The back office: adminkit's five screens over Substrata's own data. */
export default async function Manage({
  params,
  searchParams,
}: {
  params: Promise<{ screen?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The owner's first visit makes them the admin, once.
  await access.claimFirstAdmin(await signedIn()).catch(() => false);
  const [{ screen }, search] = await Promise.all([params, searchParams]);
  const page = await backOfficePage({
    office,
    screen: screenOf(screen),
    who: await caller(),
    base: BASE,
    Link,
    leads: {
      inbox: 'Answers in Ask that a reader marked as wrong or unhelpful.',
      money: 'Who uses the site and what the AI work comes to. Nothing is sold yet.',
    },
    overview: async () => {
      const [actions, ask, people] = await Promise.all([
        prepared([failing, drafts]),
        asking(query).catch(() => null),
        accounts(query).catch(() => null),
      ]);
      return {
        actions,
        all: search.all === '1',
        welcome: search.welcome === '1',
        trends: [
          ...(ask ? [{ label: 'Questions asked', ...ask.questions }] : []),
          ...(people ? [{ label: 'New accounts', now: people.now, before: people.before }] : []),
        ],
      };
    },
    inbox: async () => ({
      items: (await thumbsDown(query)).map((thumb) => ({
        id: thumb.id,
        receivedAt: thumb.at,
        from: thumb.question ?? 'An answer in Ask',
        kind: 'Thumbs down',
        byline: [thumb.reason?.replaceAll('-', ' '), thumb.surface].filter(Boolean).join(' · '),
        message: [
          thumb.text && `The reader wrote: ${thumb.text}`,
          thumb.answer && `The answer: ${thumb.answer.slice(0, 600)}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        done: false,
        ...(thumb.question
          ? {
              act: { label: 'Ask it again', href: `/chat?q=${encodeURIComponent(thumb.question)}` },
            }
          : {}),
      })),
      emptyAction: { label: 'Try a question yourself', href: '/chat' },
    }),
    people: async () => {
      const [managers, pending, events] = await Promise.all([
        access.managers(),
        access.pendingInvites(),
        access.recentEvents(15),
      ]);
      const fresh = typeof search.invite === 'string' ? search.invite : null;
      return {
        managers,
        pending,
        events,
        invite,
        revoke,
        remove,
        ...(fresh ? { fresh: `${SITE.url}${BASE}/join?t=${encodeURIComponent(fresh)}` } : {}),
      };
    },
    health: async () => {
      const [data, ask, queue] = await Promise.all([
        query('SELECT 1').then(
          () => true,
          () => false,
        ),
        asking(query).catch(() => null),
        reviewQueue().catch(() => null),
      ]);
      const ai = usableChain(freeChain('SUBSTRATA'), process.env).length > 0;
      const totals = portalTotals();
      return {
        checks: [
          { id: 'site', ok: true },
          { id: 'data', ok: data },
          { id: 'mail', ok: mailConfigured() },
          {
            id: 'chat',
            ok: ai && (!ask || ask.day.failed <= ask.day.answered),
            ...(!ai
              ? { status: 'No AI provider is set up.' }
              : ask
                ? {
                    status: `${ask.day.answered} answered and ${ask.day.failed} failed in the last day`,
                  }
                : {}),
          },
          {
            id: 'news',
            name: 'Reading the news',
            ok: queue !== null,
            status: queue
              ? `${plural(queue.waiting, 'lead')} waiting`
              : 'The queue cannot be read.',
          },
        ],
        notes: [`${totals.sourced} of ${totals.producers} producers have a source.`],
        support: {
          errors: [],
          links: [{ label: 'The health check', href: '/api/health' }],
        },
      };
    },
    money: async () => {
      const [people, ai] = await Promise.all([
        accounts(query).catch(() => null),
        aiThisMonth(query).catch(() => null),
      ]);
      return {
        figures:
          people && ai
            ? [
                { label: 'Accounts', value: people.all },
                { label: 'AI calls this month, on free keys', value: ai.calls },
                { label: 'Held back so readers could ask', value: ai.held },
              ]
            : null,
        links: [
          {
            title: 'What the research covers',
            body: `Nothing is sold on ${SITE.name} yet, so these are the figures there are.`,
            href: '/bottlenecks',
          },
        ],
      };
    },
    own: {
      numbers: async () => {
        const facts = await usageFacts(query, (text, params) =>
          accountsDatabase().query(text, params),
        ).catch(() => null);
        return <Numbers report={facts && usageReport(facts, new Date())} base={BASE} Link={Link} />;
      },
    },
  });
  if (!page) notFound();
  return (
    <Shell>
      <Page>{page}</Page>
    </Shell>
  );
}
