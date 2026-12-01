import Link from '@/components/link';
import { askHref } from '@/lib/home-asks';

export function AskAbout({ name, kind }: { name: string; kind: 'company' | 'chain' }) {
  const question =
    kind === 'company'
      ? `Trace the sourced upstream dependencies of ${name}. Explain its role in the chain and flag gaps in the evidence.`
      : `Trace the sourced downstream dependencies of ${name}. Show the companies that depend on it or sell into it, and flag gaps in the evidence.`;

  return (
    <Link
      className="tap inline-flex min-h-11 items-center text-sm text-accent underline-offset-4 hover:underline"
      href={askHref(question)}
    >
      {kind === 'company' ? 'Ask about this company' : 'Ask about this chain'}
    </Link>
  );
}
