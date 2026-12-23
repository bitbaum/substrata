/** What the back office reads. Counts and thumbs only: nothing here names a reader. */
type Query = (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

export interface Thumb {
  id: string;
  at: string;
  question: string | null;
  answer: string | null;
  reason: string | null;
  text: string | null;
  surface: string | null;
}

/** Thumbs down under Ask's answers, newest first, each with what was asked and answered. */
export async function thumbsDown(query: Query, days = 30, limit = 50): Promise<Thumb[]> {
  const { rows } = await query(
    `SELECT f.id, f.created_at, f.reason, f.text, a.content AS answer, a.surface, q.content AS question
       FROM chat_feedback f
       LEFT JOIN chat_turns a ON a.id = f.message_id AND a.conversation_id = f.conversation_id
       LEFT JOIN LATERAL (
         SELECT content FROM chat_turns t
          WHERE t.conversation_id = f.conversation_id AND t.role = 'user' AND t.created_at <= a.created_at
          ORDER BY t.created_at DESC LIMIT 1) q ON true
      WHERE f.verdict = 'down' AND f.created_at > now() - make_interval(days => $1::int)
      ORDER BY f.created_at DESC, f.id DESC LIMIT $2::int`,
    [days, limit],
  );
  const text = (value: unknown) => (value == null || value === '' ? null : String(value));
  return rows.map((row) => ({
    id: String(row.id),
    at: new Date(row.created_at as string | Date).toISOString(),
    question: text(row.question),
    answer: text(row.answer),
    reason: text(row.reason),
    text: text(row.text),
    surface: text(row.surface),
  }));
}

export interface Weeks {
  now: number;
  before: number;
}

/** Questions asked, and how many of the last day's answers failed. */
export async function asking(
  query: Query,
): Promise<{ questions: Weeks; day: { answered: number; failed: number } }> {
  const { rows } = await query(
    `SELECT count(*) FILTER (WHERE role = 'user' AND created_at > now() - interval '7 days') AS week,
            count(*) FILTER (WHERE role = 'user' AND created_at <= now() - interval '7 days') AS before,
            count(*) FILTER (WHERE role = 'assistant' AND failed AND created_at > now() - interval '1 day') AS failed,
            count(*) FILTER (WHERE role = 'assistant' AND NOT failed AND created_at > now() - interval '1 day') AS answered
       FROM chat_turns WHERE created_at > now() - interval '14 days'`,
  );
  const row = rows[0] ?? {};
  return {
    questions: { now: Number(row.week ?? 0), before: Number(row.before ?? 0) },
    day: { answered: Number(row.answered ?? 0), failed: Number(row.failed ?? 0) },
  };
}

/** Accounts: made this week, the week before, and in all. */
export async function accounts(query: Query): Promise<Weeks & { all: number }> {
  const { rows } = await query(
    `SELECT count(*) AS all,
            count(*) FILTER (WHERE created_at > now() - interval '7 days') AS week,
            count(*) FILTER (WHERE created_at > now() - interval '14 days'
                               AND created_at <= now() - interval '7 days') AS before
       FROM users`,
  );
  const row = rows[0] ?? {};
  return {
    now: Number(row.week ?? 0),
    before: Number(row.before ?? 0),
    all: Number(row.all ?? 0),
  };
}

/** AI use this month on the free keys: calls made, and calls held back for readers. */
export async function aiThisMonth(query: Query): Promise<{ calls: number; held: number }> {
  const { rows } = await query(
    `SELECT coalesce(sum(calls), 0) AS calls, coalesce(sum(held), 0) AS held
       FROM research_ai_spend WHERE day >= date_trunc('month', now() AT TIME ZONE 'utc')::date`,
  );
  return { calls: Number(rows[0]?.calls ?? 0), held: Number(rows[0]?.held ?? 0) };
}
