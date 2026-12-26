import { usageReport } from '@bitbaum/adminkit/numbers';
import { answerMetrics, productMetrics } from '@bitbaum/adminkit/products';

import { accountsDatabase, database } from '@/lib/db';
import { usageFacts } from '@/lib/manage/usage';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/metrics: how many people use Substrata, for the owner's page of
 * all products (Loki, Business). Counts only, no name or address. Without the
 * token, or while none is set, the answer is "not found" and nothing is read.
 */
export const GET = (request: Request) =>
  answerMetrics(request, process.env.ADMIN_METRICS_TOKEN, async () => {
    const facts = await usageFacts(
      (text, params) => database().query(text, params),
      (text, params) => accountsDatabase().query(text, params),
    );
    return productMetrics({ app: 'substrata', report: usageReport(facts, new Date()) });
  });
