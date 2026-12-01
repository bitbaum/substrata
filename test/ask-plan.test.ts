/**
 * Ask's latency budget, as tests: the lookups a page question obviously needs
 * are made before the model is called, so a page question costs one model call
 * (two at most), and the exposure answer carries tickers with the correct
 * listed-vs-parent status. Measured live before this existed (2026-09-25):
 * 9-33 s to first text, answers from 2-4 model calls, Hitachi Energy called
 * "listed", citations as 【/path】.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { planLookups, bottleneckIn, webQuery } from '../lib/chat-agent/plan';
import { runAgent, type AgentEvent } from '../lib/chat-agent/loop';
import type { ModelTurn } from '../lib/chat-agent/turn';
import { tidyAnswer } from '../lib/chat-agent/parse';
import { readerContext } from '../lib/chat-context';
import { runTool } from '../lib/chat-tools/registry';
import { emptyLedger } from '../lib/chat-tools/ledger';
import { listingLine } from '../lib/chat-tools/exposure';

const leads = async () => [];

test('the planner honors explicit trace directions for companies and bottlenecks', () => {
  for (const [question, direction] of [
    ['Trace downstream dependencies of ASML', 'downstream'],
    ['Trace upstream dependencies of EUV lithography scanners', 'upstream'],
  ]) {
    const plan = planLookups(question, readerContext({}), {});
    const trace = plan.calls.find((call) => call.name === 'trace_dependencies');
    assert.ok(trace, question);
    assert.equal(JSON.parse(trace.args).direction, direction, question);
  }
});

/** A model that asks for a tool on every turn it is offered tools — the worst case. */
function greedyModel(log: { tools: boolean; system: string }[]): ModelTurn {
  return async ({ messages, tools, onText }) => {
    log.push({ tools: Boolean(tools?.length), system: String(messages[0].content) });
    if (tools?.length)
      return {
        text: '',
        calls: [{ name: 'list_bottlenecks', args: JSON.stringify({ limit: log.length }) }],
        model: 'groq/m',
      };
    onText('An answer.');
    return { text: 'An answer.', calls: [], model: 'groq/m' };
  };
}

async function ask(question: string, path: string) {
  const log: { tools: boolean; system: string }[] = [];
  const events: AgentEvent[] = [];
  await runAgent({
    question,
    history: [],
    context: readerContext({ path }),
    turn: greedyModel(log),
    env: { leads },
    emit: (e) => events.push(e),
  });
  const done = events.find((e) => e.type === 'done');
  assert.ok(done && done.type === 'done', 'the question was answered');
  return { log, events, data: done.data };
}

const MEASURED = [
  ['Who makes EUV scanners and how well sourced is that?', '/bottlenecks/euv-lithography-scanners'],
  ['What is new on gallium export controls?', '/bottlenecks/gallium-refined'],
  ['Which listed companies are exposed to transformer lead times?', '/exposure'],
] as const;

test('the three measured questions are each answered by ONE model call, with no tools offered', async () => {
  for (const [question, path] of MEASURED) {
    const { log, data } = await ask(question, path);
    assert.equal(log.length, 1, `${question}: one model call`);
    assert.equal(log[0].tools, false, `${question}: the lookups were already made`);
    assert.equal(data.timing?.calls, 1);
  }
});

test('any page question costs at most two model calls, even for a model that always wants more', async () => {
  const pages = [
    ['What changed recently here?', '/bottlenecks/gallium-refined'],
    [
      'Compare this with the other lithography bottlenecks',
      '/bottlenecks/euv-lithography-scanners',
    ],
    ['Why does this matter for AI chips?', '/bottlenecks/euv-lithography-scanners'],
    ['What does ASML depend on?', '/markets/asml'],
    ['Tell me about the tickers here', '/exposure'],
  ];
  for (const [question, path] of pages) {
    const { log } = await ask(question, path);
    assert.ok(log.length <= 2, `${question} on ${path}: ${log.length} model calls`);
  }
});

test('the planner looks up leads for news and exposure for listings, never the web', () => {
  const gallium = planLookups(
    'What is new on gallium export controls?',
    readerContext({ path: '/bottlenecks/gallium-refined' }),
    { leads },
  );
  // Export controls are rules as well as news: the rule record answers half of it.
  assert.deepEqual(
    gallium.calls.map((c) => c.name),
    ['recent_leads', 'policy_rules'],
  );
  const exposure = planLookups(
    'Which listed companies are exposed to transformer lead times?',
    readerContext({ path: '/exposure' }),
    { leads },
  );
  assert.equal(bottleneckIn('transformer lead times')?.slug, 'large-power-transformer-slots');
  assert.ok(exposure.calls.some((c) => c.name === 'listed_exposure'));
  assert.ok(exposure.confident);
  for (const [q, p] of MEASURED)
    assert.ok(
      !planLookups(q, readerContext({ path: p }), { leads }).calls.some(
        (c) => c.name === 'web_search',
      ),
    );
});

test('the exposure tool says Hitachi Energy trades only through its parent, with tickers', async () => {
  const { result } = await runTool(
    'listed_exposure',
    JSON.stringify({ bottleneck: 'Large power transformer slots' }),
    { ledger: emptyLedger() },
  );
  const data = JSON.parse(result);
  const hitachi = data.holders.find((h: { company: string }) => h.company === 'Hitachi Energy');
  assert.ok(hitachi, 'Hitachi Energy holds transformer slots');
  assert.match(hitachi.listing, /^NOT listed itself — its parent Hitachi is listed: 6501 JP/);
  const mitsubishi = data.holders.find(
    (h: { company: string }) => h.company === 'Mitsubishi Electric',
  );
  assert.equal(mitsubishi?.listing, 'Listed: 6503 JP (Tokyo)');
  assert.ok(Array.isArray(data.companies_resting_on_it));
});

test('listing lines for every status', () => {
  assert.equal(listingLine(null), 'Listing not looked up (no directory page)');
  assert.equal(
    listingLine({ status: 'private', note: 'x', checkedOn: '2026-09-24' }),
    'Private — no listed shares',
  );
  assert.equal(
    listingLine({ status: 'none-found', query: 'x', checkedOn: '2026-09-24' }),
    'No listing found',
  );
});

test('a news question on a page gets its lookups, not the page-only shortcut', async () => {
  const { data } = await ask(
    'What is new on gallium export controls?',
    '/bottlenecks/gallium-refined',
  );
  assert.equal(data.timing?.planned, 2, 'recent_leads and the rules were looked up');
});

test('training-format citation markers become markdown links, or go', () => {
  assert.equal(
    tidyAnswer('ASML makes them (Sourced)【ASML](/markets/asml). Stray 】 too.'),
    'ASML makes them (Sourced)[ASML](/markets/asml). Stray  too.',
  );
  assert.equal(
    tidyAnswer('Only Anthropic depends on it【/bottlenecks/large-power-transformer-slots】.'),
    'Only Anthropic depends on it ([Large power transformer slots](/bottlenecks/large-power-transformer-slots)).',
  );
  assert.equal(
    tidyAnswer('Per ASML【https://www.asml.com/en/products】 and 【3†L1-L4】 [W1]【W2】.'),
    'Per ASML ([source](https://www.asml.com/en/products)) and [W1] [W2].',
  );
});

test('the web is searched for the subject of a question, not its wording', () => {
  // Live (2026-10-22): the question sent verbatim brought back OpenAI and the
  // Open University — the engine matched "open".
  assert.equal(webQuery('What open jobs are there in Niger?'), 'jobs in Niger');
  assert.equal(
    webQuery('Are there power grid jobs in Germany?'),
    'power engineering jobs in Germany',
  );
  assert.equal(webQuery('What is the price of gallium?'), 'the price of gallium');
  assert.equal(
    webQuery('Who makes EUV lithography machines?'),
    'Who makes EUV lithography machines',
  );
  assert.equal(
    planLookups('What open jobs are there in Niger?', readerContext({}), {}).webQuery,
    'jobs in Niger',
  );
});
