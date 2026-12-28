/**
 * What Ask keeps and where a question goes, said at the box: the same words
 * on the front page, in the panel and on /chat.
 *
 * Both halves are read from the code that does them. Every turn is written
 * to `chat_turns` under random ids for the nightly review
 * (lib/chat-review/log.ts); the free chain's providers are the ones
 * `GET /api/chat` lists (lib/chat/models.ts labels each `provider · model`),
 * so a provider added to the chain is named here without an edit.
 */

/** The one line under every Ask box. */
export const ASK_KEPT = 'Questions and answers are stored without your name and reviewed.';

/** A provider's own spelling; an id this list does not know is shown as it is. */
const PROVIDER_NAME: Record<string, string> = {
  groq: 'Groq',
  openrouter: 'OpenRouter',
};

/** The providers behind the offered models, in chain order, each once. */
export function providerNames(models: readonly { id: string; label: string }[]): string[] {
  const names: string[] = [];
  for (const model of models) {
    if (model.id === 'auto') continue;
    const id = model.label.split(' · ')[0]?.trim();
    if (!id) continue;
    const name = PROVIDER_NAME[id] ?? id;
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/** "Groq", "Groq and OpenRouter", "Groq, OpenRouter and Cerebras"; empty when none is known yet. */
export function providerList(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** Where a question on the free models goes, as a sentence. */
export function answeredBy(models: readonly { id: string; label: string }[]): string {
  const list = providerList(providerNames(models));
  return list ? `Answered by AI models at ${list}.` : 'Answered by outside AI models.';
}
