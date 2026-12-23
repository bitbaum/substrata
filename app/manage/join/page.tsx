import { invitationPage } from '@bitbaum/adminkit/react';

import Link from '@/components/link';
import { Page, Shell } from '@/components/portal/Shell';
import { access, signedIn } from '@/lib/manage/access';
import { signInHref } from '@/lib/sign-in-href';
import { SITE } from '@/lib/site';
import { accept } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Invitation',
  robots: { index: false, follow: false },
  // The address holds the invitation: no other site is told it.
  referrer: 'no-referrer' as const,
};

/** Where an invitation to run Substrata lands. Opening it changes nothing. */
export default async function Join({
  searchParams,
}: {
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  const { t } = await searchParams;
  const token = typeof t === 'string' ? t : '';
  const page = await invitationPage({
    product: SITE.name,
    token,
    peek: (value) => access.peek(value).catch(() => null),
    user: await signedIn(),
    homeHref: '/',
    signInHref: signInHref(`/manage/join?t=${encodeURIComponent(token)}`),
    accept: accept.bind(null, token),
    Link,
  });
  return (
    <Shell>
      <Page>{page}</Page>
    </Shell>
  );
}
