import NextLink from 'next/link';
import type { ComponentProps } from 'react';

/**
 * The site's link: it does not preload its target unless a link asks to
 * (`prefetch`). Import this, never `next/link` (ESLint enforces it).
 *
 * Next preloads every link that scrolls into view, and these pages are drawn
 * on request. Measured in a browser on 2026-11-29: one visit to this site's
 * home page made 27 preload requests to the server; Solon, built the same way,
 * made 91 to 778 a visit and stopped answering under a handful of readers
 * (solon#643). A reader now costs the server one page per page read.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
