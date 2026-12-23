import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { createManagers, isNamedOwner } from '@bitbaum/accountkit/auth/managers';

import { accounts, aiThisMonth, asking, thumbsDown } from '../lib/manage/data';
import { usageFacts } from '../lib/manage/usage';

/** The back office's files applied twice to a real in-memory Postgres (every one must be re-runnable). */
async function setUp() {
  const pg = new PGlite();
  for (const name of [
    '001-research-service.sql',
    '005-desk.sql',
    '008-ai-spend.sql',
    '015-chat-review.sql',
    '017-accounts.sql',
    '019-back-office.sql',
  ]) {
    const sql = readFileSync(`scripts/db/${name}`, 'utf8');
    await pg.exec(sql);
    await pg.exec(sql);
  }
  const query = (text: string, params?: unknown[]) =>
    pg.query<Record<string, unknown>>(text, params);
  return { pg, query };
}

test('the owner becomes the admin once, by a confirmed address, and invites the next', async () => {
  const { pg, query } = await setUp();
  const access = createManagers<{ id: string; email: string; emailVerified: boolean }>({
    run: async (text, params) => (await query(text, [...params])).rows,
    isBootstrapAdmin: (who) => isNamedOwner(who, { OWNER_EMAILS: 'owner@example.org' }),
  });
  await pg.exec(
    `INSERT INTO users (id, email) VALUES ('o', 'owner@example.org'), ('p', 'p@example.org')`,
  );
  const owner = { id: 'o', email: 'owner@example.org', emailVerified: false };
  assert.equal(await access.claimFirstAdmin(owner), false);
  assert.equal(await access.claimFirstAdmin({ ...owner, emailVerified: true }), true);
  const token = await access.invite({ userId: 'o', role: 'admin' }, 'staff');
  assert.equal(await access.accept(token, 'p'), 'staff');
  assert.equal(await access.accept(token, 'p'), null);
  assert.equal(await access.remove({ userId: 'o', role: 'admin' }, 'p'), true);
  assert.equal((await access.recentEvents()).length, 4);
  await pg.close();
});

test('a thumbs down comes with its own question, not a later one', async () => {
  const { pg, query } = await setUp();
  const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  await pg.exec(`INSERT INTO chat_turns (id, conversation_id, role, content, failed, created_at) VALUES
    ('${id(1)}', '${id(9)}', 'user', 'Who makes helium?', false, now() - interval '4 minutes'),
    ('${id(2)}', '${id(9)}', 'assistant', 'Few do.', false, now() - interval '3 minutes'),
    ('${id(3)}', '${id(9)}', 'user', 'And neon?', false, now() - interval '2 minutes'),
    ('${id(4)}', '${id(9)}', 'assistant', '', true, now() - interval '1 minute')`);
  await pg.exec(`INSERT INTO chat_feedback (conversation_id, message_id, verdict, reason, text) VALUES
    ('${id(9)}', '${id(2)}', 'down', 'wrong', 'Qatar is missing'),
    ('${id(9)}', '${id(8)}', 'down', NULL, NULL),
    ('${id(9)}', '${id(4)}', 'up', NULL, NULL)`);
  const seen = await thumbsDown(query);
  assert.equal(seen.length, 2);
  const [orphan, thumb] = seen;
  assert.equal(orphan!.answer, null);
  assert.equal(orphan!.question, null);
  assert.equal(thumb!.question, 'Who makes helium?');
  assert.equal(thumb!.text, 'Qatar is missing');
  assert.deepEqual(await asking(query), {
    questions: { now: 2, before: 0 },
    day: { answered: 1, failed: 1 },
  });
  await pg.close();
});

test('empty tables are zeroes, not errors', async () => {
  const { pg, query } = await setUp();
  assert.deepEqual(await accounts(query), { now: 0, before: 0, all: 0 });
  assert.deepEqual(await aiThisMonth(query), { calls: 0, held: 0 });
  assert.deepEqual(await thumbsDown(query), []);
  await pg.close();
});

test('the Numbers screen has everybody with an account, and acts that name nobody', async () => {
  const { pg, query } = await setUp();
  await pg.exec(`INSERT INTO users (id, email, name) VALUES ('r', 'r@example.org', 'Reader')`);
  await pg.exec(`INSERT INTO chat_turns (id, conversation_id, role, content, failed) VALUES
    (gen_random_uuid(), gen_random_uuid(), 'user', 'Who makes helium?', false),
    (gen_random_uuid(), gen_random_uuid(), 'assistant', 'Few do.', false)`);
  await pg.exec(`INSERT INTO research_desk_marks VALUES ('r', 'event:1', 'saved')`);
  const facts = await usageFacts(query, query);
  assert.equal(facts.people[0]?.name, 'Reader');
  assert.deepEqual(facts.use.map(({ actor, what, times }) => [actor, what, times]).sort(), [
    [null, 'Asked a question', 1],
    [null, 'Marked something saved on their desk', 1],
  ]);
  assert.doesNotMatch(JSON.stringify(facts.use), /helium|event:1/);
  await pg.close();
});
