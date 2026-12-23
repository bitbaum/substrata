import { readFileSync } from 'node:fs';
import path from 'node:path';

const SHA = /^[0-9a-f]{7,40}$/;
const ENV_KEYS = ['RELEASE_COMMIT', 'GIT_COMMIT', 'SOURCE_COMMIT'] as const;

/**
 * The commit this server was built from, or null when it cannot be told.
 * The fleet deploy stages a receipt at public/.well-known/fleet-release.json
 * ({ repo, commit, createdAt }); an env value wins when one is set. Never
 * throws: a missing or unreadable receipt is a null, nothing more.
 */
export function releaseCommit(
  env: Record<string, string | undefined> = process.env,
  file = path.join(process.cwd(), 'public', '.well-known', 'fleet-release.json'),
): string | null {
  for (const key of ENV_KEYS) {
    const value = env[key]?.trim().toLowerCase();
    if (value && SHA.test(value)) return value;
  }
  try {
    const body = JSON.parse(readFileSync(file, 'utf8')) as { commit?: unknown };
    const commit = typeof body?.commit === 'string' ? body.commit.trim().toLowerCase() : '';
    return SHA.test(commit) ? commit : null;
  } catch {
    return null;
  }
}
