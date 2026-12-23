/**
 * The shell every page renders inside. The chrome itself is client-side
 * (components/shell/AppFrame.tsx: sidebar, top bar, tab bar, palette); this
 * server half reads the session once and hands down only what differs by
 * reader — whether they are signed in, whether they review, and the account
 * menu, which needs server actions to sign in and out.
 *
 * The current page comes from the URL (usePathname), not from a prop each
 * page passed, so a sub-page like /careers/paths marks its own row.
 */
import React from 'react';
import Link from '@/components/link';
import type { SiteChrome } from 'sitekit';
import { SiteFooter } from 'sitekit/react';

import { siteChrome } from '@/config/site-content';
import { FOOTER_NAV } from '@/config/site-nav';
import { currentSession, isReviewer } from '@/lib/auth';
import { isStaff } from '@bitbaum/accountkit/auth/roles';
import { SITE, correctionUrl } from '@/lib/site';
import { AppFrame } from '@/components/shell/AppFrame';
import { ClientAccountMenu } from '@/components/shell/ClientAccountMenu';
import { AccountMenu } from './AccountMenu';
import { FreshnessBadge } from './FreshnessBadge';
import { SectionNav } from './SectionNav';

/**
 * The footer is sitekit's (`SiteFooter`, application appearance): its layout,
 * link targets and spacing are the package's; the note, the links and the
 * freshness line are Substrata's. The wrapper keeps the room the feedback
 * launcher and the Ask pill need below it (shell-overlays.css, ask.css).
 */
function Footer({ chrome, status }: { chrome: SiteChrome; status: React.ReactNode }) {
  return (
    <div className="site-footer mt-auto">
      <SiteFooter
        appearance="application"
        chrome={chrome}
        Link={Link}
        label="About Substrata"
        links={[
          ...FOOTER_NAV.map(({ href, label }) => ({ href, label })),
          { href: SITE.repo, label: 'Source' },
          { href: correctionUrl('Substrata'), label: 'Correction' },
        ]}
        extra={status}
      />
    </div>
  );
}

export async function Shell({
  children,
  footer = true,
  status,
  reader = 'server',
}: {
  children: React.ReactNode;
  footer?: boolean;
  /** The footer's second line; the data-freshness badge unless a page says better. */
  status?: React.ReactNode;
  /**
   * Who is reading, and where that is learned. `server` reads the session
   * while rendering — correct, and it makes the page per-request, never
   * cacheable. `client` is for a page served from a cache: the shell renders
   * the same for everyone and asks /api/me once it has loaded.
   */
  reader?: 'server' | 'client';
}) {
  const chrome = siteChrome();
  const foot = footer ? <Footer chrome={chrome} status={status ?? <FreshnessBadge />} /> : null;
  if (reader === 'client') {
    return (
      <AppFrame
        name={chrome.name}
        signedIn={false}
        reviewer={false}
        readerFromClient
        account={<ClientAccountMenu />}
        footer={foot}
      >
        {children}
      </AppFrame>
    );
  }
  const session = await currentSession();
  const actorId = session?.actorId;
  return (
    <AppFrame
      name={chrome.name}
      signedIn={Boolean(actorId)}
      reviewer={isReviewer(session)}
      manages={isStaff(session?.role)}
      account={<AccountMenu />}
      footer={foot}
    >
      {children}
    </AppFrame>
  );
}

/**
 * The page column. `sections` adds "On this page" (SectionNav), built from the
 * page's own <Heading>s — for long pages, where a reader needs to jump.
 */
export function Page({
  children,
  sections = false,
}: {
  children: React.ReactNode;
  sections?: boolean;
}) {
  return (
    <div className="page-column mx-auto max-w-shell px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      {sections ? (
        <div className="section-nav-scope">
          <SectionNav />
          <div className="min-w-0">{children}</div>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

/** "Checked events" → "checked-events": a heading's anchor, stable across renders. */
export const sectionId = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function SectionHeader({
  title,
  lede,
  stats,
  action,
}: {
  title: string;
  lede: string;
  stats?: { label: string; value: React.ReactNode; note?: React.ReactNode }[];
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-8">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h1 className="font-heading text-3xl font-semibold tracking-display text-fg-primary sm:text-4xl">
          {title}
        </h1>
        {action && <div className="text-sm">{action}</div>}
      </div>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-fg-secondary">{lede}</p>
      {stats && stats.length > 0 && (
        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden border border-subtle bg-border-subtle lg:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-surface-raised px-4 py-3 sm:px-5">
              <dt className="font-mono text-xs uppercase tracking-caps text-fg-tertiary">
                {stat.label}
              </dt>
              <dd className="mt-1.5 font-heading text-2xl font-semibold tabular-nums text-fg-primary sm:text-3xl">
                {stat.value}
              </dd>
              {stat.note && (
                <dd className="mt-1 text-xs leading-snug text-fg-muted">{stat.note}</dd>
              )}
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}

export function Heading({
  index,
  title,
  aside,
  id = sectionId(title),
}: {
  index?: string;
  title: string;
  aside?: React.ReactNode;
  /** Anchor for links and "On this page"; derived from the title unless given. */
  id?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h2
        id={id}
        data-section={title}
        className="flex items-baseline gap-3 font-heading text-xl font-semibold tracking-display text-fg-primary sm:text-2xl"
      >
        {index && <span className="font-mono text-xs text-fg-muted">{index}</span>}
        {title}
      </h2>
      {aside && <div className="text-sm text-fg-tertiary">{aside}</div>}
    </div>
  );
}

export function Legend({ items }: { items: { term: string; detail: string }[] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs uppercase tracking-caps text-fg-tertiary hover:text-fg-primary">
        What these columns mean
      </summary>
      <dl className="mt-3 grid gap-x-8 gap-y-3 border-l-2 border-subtle pl-4 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.term}>
            <dt className="font-medium text-fg-primary">{item.term}</dt>
            <dd className="mt-0.5 max-w-prose text-sm leading-relaxed text-fg-tertiary">
              {item.detail}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="font-mono text-xs uppercase tracking-caps text-fg-tertiary sm:mr-1 sm:w-20 sm:shrink-0">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export { Empty } from './Empty';
