// PROTOTYPE, throwaway. Direction M: small building blocks, styled only with M's tokens.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';
import { Switch } from '@base-ui/react/switch';
import { Dialog } from '@base-ui/react/dialog';
import { CircleCheck, CircleAlert, CircleX, CircleMinus, LoaderCircle } from 'lucide-react';

/** Portals must render inside [data-direction=F] so the tokens apply. */
export const PortalCtx = createContext<HTMLElement | null>(null);

type BtnKind = 'primary' | 'secondary' | 'quiet';
export function Button({ kind = 'secondary', className, ...p }: React.ComponentPropsWithRef<'button'> & { kind?: BtnKind }) {
  return (
    <button
      type="button"
      {...p}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--m-radius-sm)] text-[15px] font-semibold leading-tight cursor-pointer',
        'transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-[.45]',
        kind !== 'quiet' && 'min-h-9 px-3.5',
        kind === 'primary' && 'bg-[var(--m-accent)] text-[var(--m-on-accent)] hover:brightness-95',
        kind === 'secondary' && 'border border-[var(--m-border-strong)] bg-[var(--m-surface)] text-[var(--m-text)] hover:bg-[var(--m-raised)]',
        kind === 'quiet' && 'min-h-6 px-0 text-[var(--m-accent-text)] underline decoration-1 underline-offset-[3px] hover:decoration-2',
        className,
      )}
    />
  );
}

export type Tone = 'ok' | 'warn' | 'danger' | 'off' | 'checking';
const toneIcon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, off: CircleMinus, checking: LoaderCircle };
const toneText = {
  ok: 'text-[var(--m-ok)]', warn: 'text-[var(--m-warn)]', danger: 'text-[var(--m-danger)]',
  off: 'text-[var(--m-text-muted)]', checking: 'text-[var(--m-text-muted)]',
};
/** A state in words, with a shape, never colour alone. */
export function StateLine({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const I = toneIcon[tone];
  return (
    <span className={clsx('inline-flex items-start gap-1.5 font-semibold', toneText[tone], className)}>
      <I aria-hidden size={16} strokeWidth={2.25} className={clsx('mt-[3px] shrink-0', tone === 'checking' && 'animate-spin')} />
      <span>{children}</span>
    </span>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-[var(--m-text-muted)]">
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-[var(--m-border-strong)] bg-[var(--m-sunken)] transition-colors duration-100 data-[checked]:border-[var(--m-accent-text)] data-[checked]:bg-[var(--m-accent)]"
      >
        <Switch.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-[var(--m-surface)] shadow-[0_1px_2px_rgb(0_0_0/.25)] transition-transform duration-100 data-[checked]:translate-x-[18px] data-[checked]:bg-[var(--m-on-accent)]" />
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
          'h-10 w-full min-w-0 rounded-[var(--m-radius-sm)] border border-[var(--m-border-strong)] bg-[var(--m-surface)] px-3 text-[15px] text-[var(--m-text)] placeholder:text-[var(--m-text-muted)]',
          p.mono && 'tabular-nums',
        )}
      />
      {p.hint && <p id={`${id}-h`} className="text-[13px] text-[var(--m-text-muted)]">{p.hint}</p>}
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
  /** Same, by element id (for dialogs a search result opened). */
  returnToId?: string;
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
        <Dialog.Backdrop className="m-pop fixed inset-0 z-40 bg-[rgb(16_18_17/.45)]" />
        <Dialog.Popup
          data-m-dialog-open=""
          initialFocus={p.initialFocus}
          finalFocus={() => (opener.current?.isConnected ? opener.current
            : (p.returnToId && document.getElementById(p.returnToId)) || p.returnTo?.current || true)}
          className={clsx(
            'm-pop fixed left-1/2 top-[8vh] z-50 flex max-h-[84vh] w-[calc(100vw-32px)] -translate-x-1/2 flex-col overflow-hidden rounded-[var(--m-radius)] border border-[var(--m-border)] bg-[var(--m-surface)] text-[var(--m-text)] shadow-[0_16px_48px_rgb(0_0_0/.22)]',
            p.wide ? 'max-w-[560px]' : 'max-w-[480px]',
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--m-border)] px-6 pb-4 pt-5">
            <div>
              <Dialog.Title className="m-display text-[20px] font-bold leading-tight">{p.title}</Dialog.Title>
              {p.description && <Dialog.Description className="mt-1 text-[13px] text-[var(--m-text-muted)]">{p.description}</Dialog.Description>}
            </div>
            <Dialog.Close className="min-h-9 shrink-0 rounded-[var(--m-radius-sm)] px-2 text-[13px] font-semibold text-[var(--m-text-muted)] hover:bg-[var(--m-raised)]">Close</Dialog.Close>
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
        <h2 id={hid} className="m-display text-[20px] font-bold leading-tight">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** The one box style. Every bordered thing on every page uses it. */
export const box = 'rounded-[var(--m-radius)] border border-[var(--m-border)] bg-[var(--m-surface)]';
export const card = box;

/** One content width and one left edge for the top bar, the band and every page. */
export const wrap = 'mx-auto w-full max-w-[1180px] px-4 sm:px-5';

/** The first column of every table and form is this wide, so labels line up across sections. */
export const LABEL_COL = '200px';

/**
 * A table: one column template shared by the header and every row (A's rhythm:
 * label, state in words, …, actions right-aligned in the last column). On phones each row stacks.
 * The visual header is aria-hidden; cells that need it carry their own label.
 */
export function Table({ cols, head, label, children, busy, id }: {
  cols: string; head?: string[]; label: string; children: React.ReactNode; busy?: boolean; id?: string;
}) {
  return (
    <div className={clsx(box, 'overflow-hidden')} style={{ ['--cols' as string]: cols }} id={id}>
      {head && (
        <div aria-hidden className="hidden gap-x-5 border-b border-[var(--m-border)] bg-[var(--m-raised)] px-5 py-2 text-[13px] font-semibold text-[var(--m-text-muted)] md:grid md:[grid-template-columns:var(--cols)]">
          {head.map((h, i) => <span key={i}>{h}</span>)}
        </div>
      )}
      <ul aria-label={label} aria-busy={busy} className="divide-y divide-[var(--m-border)]">{children}</ul>
    </div>
  );
}
export function Row({ children, tone, id }: { children: React.ReactNode; tone?: 'danger'; id?: string }) {
  return (
    <li id={id} tabIndex={id ? -1 : undefined}
      className={clsx('grid grid-cols-1 gap-x-5 gap-y-1.5 px-5 py-3.5 focus-visible:-outline-offset-2 md:items-start md:[grid-template-columns:var(--cols)]', tone === 'danger' && 'bg-[var(--m-danger-soft)]')}>
      {children}
    </li>
  );
}
/** The action cell: always the last column, right-aligned on desktop. */
export function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-1.5 flex flex-wrap items-center gap-3 md:mt-0 md:justify-end md:justify-self-end">{children}</div>;
}

/** A form row: label in the label column, the field (max 480px) and its hint beside it. */
export function FormRow({ label, htmlFor, children, hint, hintId }: { label: React.ReactNode; htmlFor?: string; children: React.ReactNode; hint?: React.ReactNode; hintId?: string }) {
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-1.5 md:grid-cols-[200px_minmax(0,480px)]">
      {htmlFor ? <label htmlFor={htmlFor} className="font-semibold md:pt-2">{label}</label> : <div className="font-semibold md:pt-2">{label}</div>}
      <div className="flex min-w-0 flex-col gap-1.5">
        {children}
        {hint && <p id={hintId} className="text-[13px] text-[var(--m-text-muted)]">{hint}</p>}
      </div>
    </div>
  );
}
/** Under a form: buttons start at the field column. */
export function FormActions({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-5 md:grid-cols-[200px_minmax(0,1fr)]">
      <div className="flex flex-wrap items-center gap-3 md:col-start-2">{children}</div>
    </div>
  );
}

export const inputCls = 'h-10 w-full min-w-0 rounded-[var(--m-radius-sm)] border border-[var(--m-border-strong)] bg-[var(--m-surface)] px-3 text-[15px] text-[var(--m-text)] placeholder:text-[var(--m-text-muted)]';

/** A labelled input laid out as a FormRow. */
export function Field(p: {
  label: string; value: string; onChange: (v: string) => void; type?: string; hint?: React.ReactNode; placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; autoFocus?: boolean; narrow?: boolean; id?: string; readOnly?: boolean;
}) {
  const auto = useId(); const id = p.id ?? auto;
  return (
    <FormRow label={p.label} htmlFor={id} hint={p.hint} hintId={`${id}-h`}>
      <input id={id} type={p.type ?? 'text'} value={p.value} inputMode={p.inputMode} autoFocus={p.autoFocus} placeholder={p.placeholder}
        readOnly={p.readOnly} onChange={(e) => p.onChange(e.target.value)} aria-describedby={p.hint ? `${id}-h` : undefined} spellCheck={false}
        className={clsx(inputCls, p.narrow && 'max-w-[160px] tabular-nums', p.readOnly && 'bg-[var(--m-raised)] text-[var(--m-text-muted)]')} />
    </FormRow>
  );
}

/** A section: heading with an optional muted note beside it on the same baseline (as in A). */
export function Sec({ title, note, children, id, right }: { title: string; note?: React.ReactNode; children: React.ReactNode; id?: string; right?: React.ReactNode }) {
  const hid = useId();
  return (
    <section aria-labelledby={hid} id={id} tabIndex={id ? -1 : undefined} className="flex flex-col gap-3 scroll-mt-24">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={hid} className="m-display text-[20px] font-bold leading-tight">{title}</h2>
        {note && <span className="text-[13px] text-[var(--m-text-muted)]">{note}</span>}
        {right && <span className="ml-auto">{right}</span>}
      </div>
      {children}
    </section>
  );
}

/** Run a search result's landing once its page is showing (each intent fires once). */
let consumed = 0;
export function useIntent(intent: { target: string; n: number } | null | undefined, act: (target: string) => void) {
  useEffect(() => {
    if (!intent || intent.n <= consumed) return;
    // Mark it used only when it actually runs (StrictMode mounts twice and clears the first timer).
    const t = window.setTimeout(() => { if (intent.n <= consumed) return; consumed = intent.n; act(intent.target); }, 30);
    return () => window.clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent?.n]);
}
/** Bring an element into view and put focus on it (rows and sections carry tabIndex=-1). */
export function focusId(id: string) {
  requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'auto' });
    (el.matches('input,button,a,[tabindex]') ? el : el.querySelector<HTMLElement>('input,button') ?? el).focus({ preventScroll: true });
  });
}
