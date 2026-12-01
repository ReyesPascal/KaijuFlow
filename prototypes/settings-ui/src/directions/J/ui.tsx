// PROTOTYPE, throwaway. Direction E: small building blocks, styled only with E's tokens.
import { createContext, useContext, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { Switch } from '@base-ui/react/switch';
import { Dialog } from '@base-ui/react/dialog';
import { CircleCheck, CircleAlert, CircleX, CircleMinus, LoaderCircle } from 'lucide-react';

/** Portals must render inside [data-direction=E] so the tokens apply. */
export const PortalCtx = createContext<HTMLElement | null>(null);

type BtnKind = 'primary' | 'secondary' | 'quiet';
export function Button({ kind = 'secondary', className, ...p }: React.ComponentPropsWithRef<'button'> & { kind?: BtnKind }) {
  return (
    <button
      type="button"
      {...p}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--j-radius-sm)] text-[15px] font-semibold leading-tight cursor-pointer',
        'transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-[.45]',
        kind !== 'quiet' && 'min-h-9 px-3.5',
        kind === 'primary' && 'bg-[var(--j-accent)] text-[var(--j-on-accent)] hover:brightness-95',
        kind === 'secondary' && 'border border-[var(--j-border-strong)] bg-[var(--j-surface)] text-[var(--j-text)] hover:bg-[var(--j-raised)]',
        kind === 'quiet' && 'min-h-6 px-0 text-[var(--j-accent-text)] underline decoration-1 underline-offset-[3px] hover:decoration-2',
        className,
      )}
    />
  );
}

export type Tone = 'ok' | 'warn' | 'danger' | 'off' | 'checking';
const toneIcon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, off: CircleMinus, checking: LoaderCircle };
const toneText = {
  ok: 'text-[var(--j-ok)]', warn: 'text-[var(--j-warn)]', danger: 'text-[var(--j-danger)]',
  off: 'text-[var(--j-text-muted)]', checking: 'text-[var(--j-text-muted)]',
};
/** A state in words, with a shape, never colour alone. */
export function StateLine({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const I = toneIcon[tone];
  return (
    <span className={clsx('inline-flex items-start gap-1.5 font-medium', toneText[tone], className)}>
      <I aria-hidden size={16} strokeWidth={2.25} className={clsx('mt-[3px] shrink-0', tone === 'checking' && 'animate-spin')} />
      <span>{children}</span>
    </span>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--j-text-muted)]">
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-[var(--j-border-strong)] bg-[var(--j-sunken)] transition-colors duration-100 data-[checked]:border-[var(--j-accent-text)] data-[checked]:bg-[var(--j-accent)]"
      >
        <Switch.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-[var(--j-surface)] shadow-[0_1px_2px_rgb(0_0_0/.25)] transition-transform duration-100 data-[checked]:translate-x-[18px] data-[checked]:bg-[var(--j-on-accent)]" />
      </Switch.Root>
      <span aria-hidden>{checked ? 'On' : 'Off'}</span>
    </label>
  );
}

export function TextField(p: {
  label: string; value: string; onChange: (v: string) => void; type?: string; hint?: React.ReactNode;
  placeholder?: string; className?: string; id?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; autoFocus?: boolean; mono?: boolean;
}) {
  const auto = useId();
  const id = p.id ?? auto;
  return (
    <div className={clsx('flex min-w-0 flex-col gap-1.5', p.className)}>
      <label htmlFor={id} className="text-[13px] font-semibold">{p.label}</label>
      <input
        id={id}
        type={p.type ?? 'text'}
        value={p.value}
        inputMode={p.inputMode}
        autoFocus={p.autoFocus}
        placeholder={p.placeholder}
        onChange={(e) => p.onChange(e.target.value)}
        aria-describedby={p.hint ? `${id}-h` : undefined}
        spellCheck={false}
        className={clsx(
          'h-10 w-full min-w-0 rounded-[var(--j-radius-sm)] border border-[var(--j-border-strong)] bg-[var(--j-surface)] px-3 text-[15px] text-[var(--j-text)] placeholder:text-[var(--j-text-muted)]',
          p.mono && 'tabular-nums',
        )}
      />
      {p.hint && <p id={`${id}-h`} className="text-[13px] text-[var(--j-text-muted)]">{p.hint}</p>}
    </div>
  );
}

/** Fake "Save tests it": shows the fixture's result after ~600 ms, in a polite live region. */
export function useFakeSave(init?: { ok: boolean; text: string }) {
  const [s, set] = useState<{ phase: 'idle' | 'busy' | 'done'; ok?: boolean; text?: string }>(init ? { phase: 'done', ...init } : { phase: 'idle' });
  const t = useRef<number | undefined>(undefined);
  return {
    s,
    run(ok: boolean, text: string) {
      set({ phase: 'busy' });
      window.clearTimeout(t.current);
      t.current = window.setTimeout(() => set({ phase: 'done', ok, text }), 600);
    },
  };
}
export function SaveResult({ s, busyText = 'Testing…' }: { s: ReturnType<typeof useFakeSave>['s']; busyText?: string }) {
  return (
    <div role="status" aria-live="polite" className="min-h-6 text-[15px]">
      {s.phase === 'busy' && <StateLine tone="checking">{busyText}</StateLine>}
      {s.phase === 'done' && <StateLine tone={s.ok ? 'ok' : 'danger'}>{s.text}</StateLine>}
    </div>
  );
}

export function Modal(p: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: React.ReactNode; wide?: boolean;
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Where focus goes on close when the opener was not a focusable control (e.g. opened with `/`). */
  returnTo?: React.RefObject<HTMLElement | null>;
}) {
  const container = useContext(PortalCtx);
  // Remember what opened the dialog, so Escape/Close puts focus back there.
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (p.open && !wasOpen.current) {
    const a = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    opener.current = a && a !== document.body ? a : null;
  }
  wasOpen.current = p.open;
  return (
    <Dialog.Root open={p.open} onOpenChange={p.onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="j-pop fixed inset-0 z-40 bg-[rgb(16_18_17/.45)]" />
        <Dialog.Popup
          initialFocus={p.initialFocus}
          finalFocus={() => (opener.current?.isConnected ? opener.current : p.returnTo?.current ?? true)}
          className={clsx(
            'j-pop fixed left-1/2 top-[8vh] z-50 flex max-h-[84vh] w-[calc(100vw-32px)] -translate-x-1/2 flex-col overflow-hidden rounded-[var(--j-radius)] border border-[var(--j-border)] bg-[var(--j-surface)] text-[var(--j-text)] shadow-[0_16px_48px_rgb(0_0_0/.22)]',
            p.wide ? 'max-w-[560px]' : 'max-w-[480px]',
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--j-border)] px-6 pb-4 pt-5">
            <div>
              <Dialog.Title className="j-display text-[22px] font-bold leading-tight">{p.title}</Dialog.Title>
              {p.description && <Dialog.Description className="mt-1 text-[13px] text-[var(--j-text-muted)]">{p.description}</Dialog.Description>}
            </div>
            <Dialog.Close className="min-h-9 shrink-0 rounded-[var(--j-radius-sm)] px-2 text-[13px] font-semibold text-[var(--j-text-muted)] hover:bg-[var(--j-raised)]">Close</Dialog.Close>
          </div>
          <div className="overflow-y-auto px-6 py-5">{p.children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Section({ title, aside, children, className, id }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  const hid = useId();
  return (
    <section aria-labelledby={hid} className={clsx('flex flex-col gap-3', className)} id={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={hid} className="j-display text-[20px] font-bold leading-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export const card = 'rounded-[var(--j-radius)] border border-[var(--j-border)] bg-[var(--j-surface)]';

/** The one card every area and indexer uses. Same anatomy everywhere:
 *  title row (title left, control right) / state in words / body / footer (note left, action right). */
export function Card({ title, titleId, control, state, children, note, action, tone, className, id, as = 'article', muted, level = 3 }: {
  title: React.ReactNode; titleId?: string; control?: React.ReactNode; state?: React.ReactNode; children?: React.ReactNode;
  note?: React.ReactNode; action?: React.ReactNode; tone?: 'danger'; className?: string; id?: string; as?: 'article' | 'li' | 'section'; muted?: boolean; level?: 2 | 3;
}) {
  const auto = useId();
  const hid = titleId ?? auto;
  const Tag = as;
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <Tag id={id} aria-labelledby={hid} tabIndex={id ? -1 : undefined}
      className={clsx(card, 'flex min-w-0 flex-col', tone === 'danger' && 'border-[var(--j-danger)]', muted && 'bg-[var(--j-bg)]', className)}>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex min-h-7 items-start justify-between gap-4">
          <H id={hid} className={clsx('j-display min-w-0 text-[20px] font-bold leading-tight [overflow-wrap:anywhere]', muted && 'text-[var(--j-text-muted)]')}>{title}</H>
          {control}
        </div>
        {state && <div className="min-h-6">{state}</div>}
        {children}
      </div>
      {(note || action) && (
        <div className={clsx('flex min-h-[60px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-5 py-3',
          tone === 'danger' ? 'border-[var(--j-danger)] bg-[var(--j-danger-soft)]' : 'border-[var(--j-border)]')}>
          <div className="min-w-0 flex-1 text-[13px] text-[var(--j-text-muted)]">{note}</div>
          {action && <div className="ml-auto flex shrink-0 items-center gap-3">{action}</div>}
        </div>
      )}
    </Tag>
  );
}

/** The strict grid: two equal columns on wide screens, one on narrow; rows stretch so cards in a row match. */
export const grid = 'grid grid-cols-1 gap-4 lg:grid-cols-2';
/** One left edge and one width for every page's content. */
export const wrap = 'mx-auto w-full max-w-[1120px] px-4 sm:px-8';
