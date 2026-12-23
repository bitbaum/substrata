/**
 * Who runs Substrata (fleet AGENTS.md, "The back office"): the role on the
 * account. The rules are accountkit's; the first admin is the owner the
 * deployment names (OWNER_EMAILS or OWNER_ACTOR_IDS), and only while there is
 * no admin. Everybody after that is invited from the People screen.
 */
import { createManagers, isNamedOwner } from '@bitbaum/accountkit/auth/managers';

import { authEnabled, getSession } from '@/lib/auth';
import { accountsDatabase } from '@/lib/db';

type User = NonNullable<Awaited<ReturnType<typeof getSession>>>['user'];

export const access = createManagers<User>({
  run: async (text, params) => (await accountsDatabase().query(text, [...params])).rows,
  isBootstrapAdmin: (user) => isNamedOwner(user),
});

/** The signed-in account, or null; null too when accounts cannot be read. */
export async function signedIn(): Promise<User | null> {
  if (!authEnabled) return null;
  return (await getSession().catch(() => null))?.user ?? null;
}

/** The signed-in person as a manager, or null. Read again in every action. */
export async function caller() {
  return access.managerOf(await signedIn());
}
