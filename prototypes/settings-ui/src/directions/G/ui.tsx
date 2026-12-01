// PROTOTYPE, throwaway. Direction G: small building blocks, styled only with E's tokens.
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
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--g-radius-sm)] text-[15px] font-semibold leading-tight cursor-pointer',
        'transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-[.45]',
        kind !== 'quiet' && 'min-h-9 px-3.5',
        kind === 'primary' && 'bg-[var(--g-accent)] text-[var(--g-on-accent)] hover:brightness-95',
        kind === 'secondary' && 'border border-[var(--g-border-strong)] bg-[var(--g-surface)] text-[var(--g-text)] hover:bg-[var(--g-raised)]',
        kind === 'quiet' && 'min-h-6 px-0 text-[var(--g-accent-text)] underline decoration-1 underline-offset-[3px] hover:decoration-2',
        className,
      )}
    />
  );
}

export type Tone = 'ok' | 'warn' | 'danger' | 'off' | 'checking';
const toneIcon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, off: CircleMinus, checking: LoaderCircle };
const toneText = {
  ok: 'text-[var(--g-ok)]', warn: 'text-[var(--g-warn)]', danger: 'text-[var(--g-danger)]',
  off: 'text-[var(--g-text-muted)]', checking: 'text-[var(--g-text-muted)]',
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
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--g-text-muted)]">
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-[var(--g-border-strong)] bg-[var(--g-sunken)] transition-colors duration-100 data-[checked]:border-[var(--g-accent-text)] data-[checked]:bg-[var(--g-accent)]"
      >
        <Switch.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-[var(--g-surface)] shadow-[0_1px_2px_rgb(0_0_0/.25)] transition-transform duration-100 data-[checked]:translate-x-[18px] data-[checked]:bg-[var(--g-on-accent)]" />
      </Switch.Root>
      <span aria-hidden>{checked ? 'On' : 'Off'}</span>
    </label>
  );
}

export function TextField(p: {
  label: string; value: string; onChange: (v: string) => void; type?: string; hint?: React.ReactNode;
  placeholder?: string; className?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; autoFocus?: boolean; mono?: boolean;
}) {
  const id = useId();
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
          'h-10 w-full min-w-0 rounded-[var(--g-radius-sm)] border border-[var(--g-border-strong)] bg-[var(--g-surface)] px-3 text-[15px] text-[var(--g-text)] placeholder:text-[var(--g-text-muted)]',
          p.mono && 'tabular-nums',
        )}
      />
      {p.hint && <p id={`${id}-h`} className="text-[13px] text-[var(--g-text-muted)]">{p.hint}</p>}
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
        <Dialog.Backdrop className="g-pop fixed inset-0 z-40 bg-[rgb(16_18_17/.45)]" />
        <Dialog.Popup
          initialFocus={p.initialFocus}
          finalFocus={() => (opener.current?.isConnected ? opener.current : p.returnTo?.current ?? document.querySelector<HTMLElement>("[data-direction='G'] [role=search] input") ?? true)}
          className={clsx(
            'g-pop fixed left-1/2 top-[8vh] z-50 flex max-h-[84vh] w-[calc(100vw-32px)] -translate-x-1/2 flex-col overflow-hidden rounded-[var(--g-radius)] border border-[var(--g-border)] bg-[var(--g-surface)] text-[var(--g-text)] shadow-[0_16px_48px_rgb(0_0_0/.22)]',
            p.wide ? 'max-w-[560px]' : 'max-w-[480px]',
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--g-border)] px-6 pb-4 pt-5">
            <div>
              <Dialog.Title className="g-display text-[22px] font-bold leading-tight">{p.title}</Dialog.Title>
              {p.description && <Dialog.Description className="mt-1 text-[13px] text-[var(--g-text-muted)]">{p.description}</Dialog.Description>}
            </div>
            <Dialog.Close className="min-h-9 shrink-0 rounded-[var(--g-radius-sm)] px-2 text-[13px] font-semibold text-[var(--g-text-muted)] hover:bg-[var(--g-raised)]">Close</Dialog.Close>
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
        <h2 id={hid} className="g-display text-[20px] font-bold leading-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export const card = 'rounded-[var(--g-radius)] border border-[var(--g-border)] bg-[var(--g-surface)]';

/* ---------- G: one table pattern for every page ----------
   Columns: label (220px) / state in words + detail / meta (120px) / action (right-aligned, 260px).
   Every table on every page uses this template, so the columns line up down the whole page. */
export const COLS = 'sm:grid-cols-[220px_minmax(0,1fr)_120px_260px]';

export function Table({ head, children, label, className }: { head?: [string, string, string?, string?]; children: React.ReactNode; label?: string; className?: string }) {
  return (
    <div className={clsx(card, 'overflow-hidden', className)} role="table" aria-label={label}>
      {head && (
        <div role="row" className={clsx('hidden gap-x-6 border-b border-[var(--g-border)] bg-[var(--g-raised)] px-5 py-2 text-[13px] font-semibold text-[var(--g-text-muted)] sm:grid', COLS)}>
          <span role="columnheader">{head[0]}</span>
          <span role="columnheader">{head[1]}</span>
          <span role="columnheader">{head[2] ?? ''}</span>
          <span role="columnheader" className="text-right">{head[3] ? head[3] : <span className="sr-only">Action</span>}</span>
        </div>
      )}
      <div role="rowgroup" className="divide-y divide-[var(--g-border)]">{children}</div>
    </div>
  );
}

export function Row({ label, sub, children, detail, meta, action, bad, metaLabel }: {
  label: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode; detail?: React.ReactNode; meta?: React.ReactNode;
  action?: React.ReactNode; bad?: boolean; metaLabel?: string;
}) {
  return (
    <div role="row" className={clsx('grid gap-x-6 gap-y-1 px-5 py-4 sm:items-start', COLS, bad && 'bg-[var(--g-danger-soft)]')}>
      <span role="rowheader" className="min-w-0 font-semibold [overflow-wrap:anywhere]">
        {label}
        {sub && <span className="block text-[13px] font-normal text-[var(--g-text-muted)]">{sub}</span>}
      </span>
      <span role="cell" className="flex min-w-0 flex-col gap-0.5">
        {children}
        {detail && <span className={clsx('text-[13px] [overflow-wrap:anywhere]', bad ? 'text-[var(--g-danger)]' : 'text-[var(--g-text-muted)]')}>{detail}</span>}
      </span>
      <span role="cell" className="text-[13px] tabular-nums text-[var(--g-text-muted)] sm:pt-0.5">
        {meta && metaLabel && <span className="sm:sr-only">{metaLabel}: </span>}{meta}
      </span>
      <span role="cell" className="flex flex-wrap items-center gap-3 pt-2 sm:justify-end sm:pt-0">{action}</span>
    </div>
  );
}

/* Label-left form rows: the label sits in the same 220px column as table labels; fields start at the state column. */
export function FormRow({ id, label, hint, children, error }: { id?: string; label: React.ReactNode; hint?: React.ReactNode; error?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1.5 px-5 py-4 sm:grid-cols-[220px_minmax(0,1fr)]">
      {id ? <label htmlFor={id} className="font-semibold sm:pt-2">{label}</label> : <span className="font-semibold sm:pt-2">{label}</span>}
      <div className="flex min-w-0 flex-col gap-1.5">
        {children}
        {error && <p id={id ? `${id}-err` : undefined} className="text-[13px] font-semibold text-[var(--g-danger)]">{error}</p>}
        {hint && <p id={id ? `${id}-hint` : undefined} className="max-w-[64ch] text-[13px] text-[var(--g-text-muted)]">{hint}</p>}
      </div>
    </div>
  );
}

export function Input({ id, value, onChange, type, placeholder, inputMode, short, autoFocus, invalid, describedBy }: {
  id: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; short?: boolean; autoFocus?: boolean; invalid?: boolean; describedBy?: string;
}) {
  return (
    <input
      id={id} type={type ?? 'text'} value={value} placeholder={placeholder} inputMode={inputMode} autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)} spellCheck={false} autoComplete="off"
      aria-invalid={invalid || undefined} aria-describedby={describedBy}
      className={clsx(
        'h-10 w-full min-w-0 rounded-[var(--g-radius-sm)] border bg-[var(--g-surface)] px-3 text-[15px] tabular-nums text-[var(--g-text)] placeholder:text-[var(--g-text-muted)]',
        invalid ? 'border-[var(--g-danger)]' : 'border-[var(--g-border-strong)]',
        short ? 'max-w-[140px]' : 'max-w-[440px]',
      )}
    />
  );
}

/** The Save row of a form: empty label column, buttons start where the fields start. */
export function FormActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 px-5 py-4 sm:grid-cols-[220px_minmax(0,1fr)]">
      <span aria-hidden className="hidden sm:block" />
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}
