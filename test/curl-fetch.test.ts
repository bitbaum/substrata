/**
 * The re-check's second way to read a page: curl, when a publisher answers
 * Node's fetch with HTTP 403 (lib/quality/curl-fetch.ts says why).
 *
 * These tests need `curl` on the PATH, as the re-check itself does.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { curlFetch, lastHeaders, pageTextOrCurl } from '../lib/quality/curl-fetch';
import { pageText, ReadError } from '../lib/quality/page-text';

/** A page that says who asked, a redirect, and a refusal. */
async function withServer(run: (origin: string) => Promise<void>): Promise<void> {
  const server = createServer((request, response) => {
    if (request.url === '/moved') {
      response.writeHead(302, { Location: '/page' }).end();
    } else if (request.url === '/refused') {
      response.writeHead(403, { 'Content-Type': 'text/html' }).end('<p>no</p>');
    } else {
      response
        .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(
          `<p>asked by ${request.headers['user-agent']}, accepting ${request.headers.accept}</p>`,
        );
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('curl answers as fetch does: status, type, body, and the user agent it was given', async () => {
  await withServer(async (origin) => {
    const response = await curlFetch(`${origin}/page`, {
      headers: { 'User-Agent': 'Substrata test', Accept: '*/*' },
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') ?? '', /^text\/html/);
    assert.equal(await response.text(), '<p>asked by Substrata test, accepting */*</p>');
    const refused = await curlFetch(`${origin}/refused`);
    assert.equal(refused.status, 403);
    assert.equal(refused.ok, false);
  });
});

test('curl follows no redirect by itself: the hop is handed back, for the guard to check', async () => {
  await withServer(async (origin) => {
    const response = await curlFetch(`${origin}/moved`);
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/page');
  });
});

test('a host that does not answer fails the way fetch fails, with the cause', async () => {
  await assert.rejects(curlFetch('http://127.0.0.1:1/'), (error: Error) => {
    assert.ok(error instanceof TypeError);
    assert.equal(error.message, 'fetch failed');
    assert.ok(error.cause instanceof Error);
    return true;
  });
});

test('the last header block is the answer; an interim one before it is not', () => {
  const headers = lastHeaders(
    'HTTP/1.1 100 Continue\r\n\r\nHTTP/1.1 200 OK\r\nContent-Type: application/pdf\r\nContent-Length: 12\r\n\r\n',
  );
  assert.equal(headers.get('content-type'), 'application/pdf');
  assert.equal(headers.get('content-length'), null);
});

test('only a 403 is asked again with curl, and when curl is refused too the first refusal stands', async () => {
  type Read = typeof pageText;
  const calls: string[] = [];
  const told: string[] = [];
  const hear = (url: string) => void told.push(url);
  // Refused to fetch, readable with curl.
  const refusedThenRead: Read = async (_url, _agent, _timeout, _signal, deps) => {
    calls.push(deps?.fetch === curlFetch ? 'curl' : 'fetch');
    if (deps?.fetch !== curlFetch) throw new ReadError('HTTP 403', 403);
    return 'the page';
  };
  assert.equal(
    await pageTextOrCurl('https://a.example/x', 'agent', hear, refusedThenRead),
    'the page',
  );
  assert.deepEqual(calls, ['fetch', 'curl']);
  assert.deepEqual(told, ['https://a.example/x']);

  // Any other failure is reported as it is, and curl is not asked.
  calls.length = 0;
  const down: Read = async (_url, _agent, _timeout, _signal, deps) => {
    calls.push(deps?.fetch === curlFetch ? 'curl' : 'fetch');
    throw new ReadError('HTTP 503', 503);
  };
  await assert.rejects(pageTextOrCurl('https://a.example/x', 'agent', hear, down), /HTTP 503/);
  assert.deepEqual(calls, ['fetch']);

  // Refused both ways: the report names the 403, and nobody is told it was read.
  calls.length = 0;
  const refusedTwice: Read = async (_url, _agent, _timeout, _signal, deps) => {
    calls.push(deps?.fetch === curlFetch ? 'curl' : 'fetch');
    throw deps?.fetch === curlFetch
      ? new ReadError('HTTP 429', 429)
      : new ReadError('HTTP 403', 403);
  };
  await assert.rejects(
    pageTextOrCurl('https://a.example/x', 'agent', hear, refusedTwice),
    /HTTP 403/,
  );
  assert.deepEqual(calls, ['fetch', 'curl']);
  assert.deepEqual(told, ['https://a.example/x']);
});
