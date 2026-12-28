/**
 * What Ask keeps is said where a question is typed, and on About.
 *
 * On 2026-12-28 the site stored every question and answer for a nightly
 * review and sent each question to outside model providers, and said so
 * nowhere; X-ray, one link away, promised "Nothing you paste is kept", so a
 * reader could fairly assume the same of Ask. These tests keep the words at
 * every Ask box and keep them in step with the code that does the storing.
 */
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

import { WHAT_IT_KEEPS } from '../config/substrata-about';
import { ASK_KEPT, answeredBy, providerList, providerNames } from '../lib/chat/notice';

const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8');

const OFFERED = [
  { id: 'auto', label: 'Auto' },
  { id: 'a/one', label: 'groq · a/one' },
  { id: 'a/two', label: 'groq · a/two' },
  { id: 'b/three:free', label: 'openrouter · b/three:free' },
];

test('the providers are read from the offered models, each named once', () => {
  assert.deepEqual(providerNames(OFFERED), ['Groq', 'OpenRouter']);
  assert.equal(answeredBy(OFFERED), 'Answered by AI models at Groq and OpenRouter.');
  assert.equal(providerList(['A', 'B', 'C']), 'A, B and C');
});

test('a provider the list does not know is still named, by its id', () => {
  assert.deepEqual(providerNames([{ id: 'x', label: 'newvendor · x' }]), ['newvendor']);
});

test('before the list is read, the box still says the models are outside ones', () => {
  assert.equal(answeredBy([]), 'Answered by outside AI models.');
  assert.equal(answeredBy([{ id: 'auto', label: 'Auto' }]), 'Answered by outside AI models.');
});

test('every Ask box carries the line: the front page, the panel and /chat', () => {
  assert.match(ASK_KEPT, /stored/);
  assert.match(read('app/_home/AskBox.tsx'), /\{answeredBy\(models\)\} \{ASK_KEPT\}/);
  assert.match(read('components/portal/ResearchChat.tsx'), /className="ask-kept">\{ASK_KEPT\}</);
});

test('the line is true only while every turn is written to the log', () => {
  assert.match(read('app/api/chat/route.ts'), /chatTurnLog\(/);
  assert.match(read('lib/chat-review/log.ts'), /INSERT INTO chat_turns/);
});

test('About says what Ask keeps and where a question goes', () => {
  const about = WHAT_IT_KEEPS.map((item) => `${item.term} ${item.detail}`).join(' ');
  for (const required of ['stored', 'Groq', 'OpenRouter', 'your own key', 'Attachments']) {
    assert.ok(about.includes(required), `About never says "${required}"`);
  }
});
