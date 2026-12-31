/**
 * A second way to ask for a page: the system's `curl`, shaped as a `fetch` so
 * `guardedFetch` (lib/quality/page-text.ts) can use it hop by hop.
 *
 * WHY. In December 2026 two publishers (investor.tsmc.com and
 * www.semiconductors.org) began answering Node's own `fetch` with HTTP 403,
 * on a CI runner and on a laptop alike, while the same request made with curl
 * (same address, same user agent, no cookie) is answered 200. Their series
 * could not be re-read, so the claims that cite them could not be re-dated,
 * and on 2026-12-29 the freshness gate turned every pull request red. The
 * pages are public; only the client was refused.
 *
 * So the re-check asks again with curl when, and only when, the first answer
 * was 403. Nothing is solved or imitated: curl sends the user agents this
 * repository already sends (page-text.ts `AGENTS`, one of which names
 * Substrata), follows no redirect by itself (every hop goes back through
 * `guardedFetch` and its SSRF guard), and a publisher that refuses curl too
 * stays "unreadable", never a miss.
 *
 * Used by the re-check script (scripts/research/check-series.ts). The box's
 * scheduled quality run does not use it.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pageText, ReadError } from './page-text';

/** The largest body kept; a source page or report PDF is far below it. */
const MAX_BYTES = 64 << 20;

/** Statuses that may not carry a body in a `Response`. */
const NO_BODY: ReadonlySet<number> = new Set([204, 205, 304]);

/** The last header block curl wrote: an interim "100 Continue" comes before the real one. */
export function lastHeaders(dump: string): Headers {
  const blocks = dump.split(/\r?\n\r?\n/).filter((block) => block.trim().length > 0);
  const headers = new Headers();
  for (const line of (blocks.at(-1) ?? '').split(/\r?\n/).slice(1)) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim().toLowerCase();
    // What a reader of the body needs, and where a redirect points. The rest
    // (length, encoding) describes bytes curl has already decoded.
    if (name === 'content-type' || name === 'location') headers.set(name, line.slice(colon + 1));
  }
  return headers;
}

/** One request with curl. Fails the way `fetch` does: a TypeError "fetch failed" carrying the cause. */
export const curlFetch: typeof globalThis.fetch = async (input, init) => {
  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const dir = await mkdtemp(join(tmpdir(), 'curl-fetch-'));
  const bodyFile = join(dir, 'body');
  const headFile = join(dir, 'head');
  const args = [
    '--silent',
    '--show-error',
    '--max-time',
    '45',
    // No redirect is followed here: each hop is the guard's to check.
    '--max-redirs',
    '0',
    '--proto',
    '=http,https',
    '--max-filesize',
    String(MAX_BYTES),
    '--compressed',
    '--dump-header',
    headFile,
    '--output',
    bodyFile,
    '--write-out',
    '%{http_code}',
  ];
  new Headers(init?.headers).forEach((value, name) => args.push('--header', `${name}: ${value}`));
  args.push('--', url);
  try {
    const status = await new Promise<number>((resolve, reject) => {
      execFile(
        'curl',
        args,
        { signal: init?.signal ?? undefined, maxBuffer: 1 << 20 },
        (error, stdout, stderr) => {
          if (error && (error as NodeJS.ErrnoException).code === 'ENOENT')
            reject(new ReadError('cannot ask with curl here (no curl)'));
          else if (error)
            reject(
              new TypeError('fetch failed', {
                cause: new Error(stderr.trim().slice(0, 160) || error.message.slice(0, 160)),
              }),
            );
          else resolve(Number(stdout.trim()));
        },
      );
    });
    if (!Number.isInteger(status) || status < 200 || status > 599)
      throw new TypeError('fetch failed', { cause: new Error(`curl reported status ${status}`) });
    const headers = lastHeaders(await readFile(headFile, 'utf8'));
    if (NO_BODY.has(status)) return new Response(null, { status, headers });
    return new Response(new Uint8Array(await readFile(bodyFile)), { status, headers });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

/**
 * `pageText`, asked again with curl when the first answer was HTTP 403.
 * Any other failure is the first reader's to report, and when curl is refused
 * too, or is not installed, the first refusal stands. `onCurl` hears each
 * address that only curl could read, so a report can say so.
 */
export async function pageTextOrCurl(
  url: string,
  agent?: string,
  onCurl?: (url: string) => void,
  read: typeof pageText = pageText,
): Promise<string> {
  try {
    return await read(url, agent);
  } catch (refused) {
    if (!(refused instanceof ReadError) || refused.status !== 403) throw refused;
    let text: string;
    try {
      text = await read(url, agent, undefined, undefined, { fetch: curlFetch });
    } catch {
      throw refused;
    }
    onCurl?.(url);
    return text;
  }
}
