/** Who has an account and what readers do, for the Numbers screen (@bitbaum/adminkit/numbers). */
import { accountUsage } from '@bitbaum/accountkit/auth/usage';
import type { UsageFacts } from '@bitbaum/adminkit/numbers';

type Query = (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;

/**
 * Acts are counted per day and carry no person: Ask keeps its questions
 * without one, and what a reader marks on their desk is private to them.
 */
export async function usageFacts(query: Query, accounts: Query): Promise<UsageFacts> {
  const [people, acts] = await Promise.all([
    accountUsage(async (text, params) => (await accounts(text, [...params])).rows),
    query(
      `SELECT to_char(at AT TIME ZONE 'Europe/Zurich', 'YYYY-MM-DD') AS day, what, count(*) AS times
         FROM (
           SELECT created_at AS at, 'Asked a question' AS what FROM chat_turns WHERE role = 'user'
           UNION ALL
           SELECT marked_at, 'Marked something ' || state || ' on their desk' FROM research_desk_marks
           UNION ALL
           SELECT created_at, 'Sent a contribution' FROM research_contributions
         ) done
        WHERE at > now() - interval '61 days'
        GROUP BY 1, 2`,
    ),
  ]);
  return {
    ...people,
    use: acts.rows.map((row) => ({
      actor: null,
      day: String(row.day),
      what: String(row.what),
      times: Number(row.times),
    })),
  };
}
