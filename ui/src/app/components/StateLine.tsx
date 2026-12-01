// A state in words with its shape beside it, never colour alone (prototype K's StateLine). Shared: any page's state.
import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, CircleMinus, CircleX, LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StateTone = 'ok' | 'warn' | 'danger' | 'off' | 'checking';

const icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, off: CircleMinus, checking: LoaderCircle };
const colour = { ok: 'text-ok', warn: 'text-warn', danger: 'text-danger', off: 'text-text-muted', checking: 'text-text-muted' };

export function StateLine({ tone, children, className }: { tone: StateTone; children: ReactNode; className?: string }) {
  const I = icon[tone];
  return (
    <span className={cn('inline-flex items-start gap-1.5 font-medium', colour[tone], className)}>
      <I aria-hidden size={16} strokeWidth={2.25} className={cn('mt-[2px] shrink-0', tone === 'checking' && 'animate-spin')} />
      <span className="min-w-0">{children}</span>
    </span>
  );
}
