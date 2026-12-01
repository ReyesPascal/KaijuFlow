// PROTOTYPE, throwaway. Variant H: small building blocks (from E), made compact. Only --h-* tokens.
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
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[var(--h-radius-sm)] text-[14px] font-semibold leading-tight cursor-pointer whitespace-nowrap',
        'transition-colors duration-100 disabled:cursor-not-allowed disabled:opacity-[.45]',
        kind !== 'quiet' && 'min-h-8 px-3 max-sm:min-h-11',
        kind === 'primary' && 'bg-[var(--h-accent)] text-[var(--h-on-accent)] hover:brightness-95',
        kind === 'secondary' && 'border border-[var(--h-border-strong)] bg-[var(--h-surface)] text-[var(--h-text)] hover:bg-[var(--h-raised)]',
        kind === 'quiet' && 'min-h-6 max-sm:min-h-11 px-0 text-[var(--h-accent-text)] underline decoration-1 underline-offset-[3px] hover:decoration-2',
        className,
      )}
    />
  );
}

export type Tone = 'ok' | 'warn' | 'danger' | 'off' | 'checking';
const toneIcon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, off: CircleMinus, checking: LoaderCircle };
const toneText = {
  ok: 'text-[var(--h-ok)]', warn: 'text-[var(--h-warn)]', danger: 'text-[var(--h-danger)]',
  off: 'text-[var(--h-text-muted)]', checking: 'text-[var(--h-text-muted)]',
};
/** A state in words, with a shape, never colour alone. */
export function StateLine({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const I = toneIcon[tone];
  return (
    <span className={clsx('inline-flex items-start gap-1.5 font-medium', toneText[tone], className)}>
      <I aria-hidden size={15} strokeWidth={2.25} className={clsx('mt-[2.5px] shrink-0', tone === 'checking' && 'animate-spin')} />
      <span>{children}</span>
    </span>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[var(--h-text-muted)]">
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-label={label}
        className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border border-[var(--h-border-strong)] bg-[var(--h-sunken)] transition-colors duration-100 data-[checked]:border-[var(--h-accent-text)] data-[checked]:bg-[var(--h-accent)]"
      >
        <Switch.Thumb className="block size-[18px] translate-x-[2px] rounded-full bg-[var(--h-surface)] shadow-[0_1px_2px_rgb(0_0_0/.25)] transition-transform duration-100 data-[checked]:translate-x-[18px] data-[checked]:bg-[var(--h-on-accent)]" />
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
          'h-9 max-sm:h-11 w-full min-w-0 rounded-[var(--h-radius-sm)] border border-[var(--h-border-strong)] bg-[var(--h-surface)] px-3 text-[14px] max-sm:text-[16px] text-[var(--h-text)] placeholder:text-[var(--h-text-muted)]',
          p.mono && 'tabular-nums',
        )}
      />
      {p.hint && <p id={`${id}-h`} className="text-[13px] text-[var(--h-text-muted)]">{p.hint}</p>}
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
    <div role="status" aria-live="polite" className="min-h-5 text-[14px]">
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
        <Dialog.Backdrop className="h-pop fixed inset-0 z-40 bg-[rgb(16_18_17/.45)]" />
        <Dialog.Popup
          initialFocus={p.initialFocus}
          finalFocus={() => (opener.current?.isConnected ? opener.current : p.returnTo?.current ?? true)}
          className={clsx(
            'h-pop fixed left-1/2 top-[8vh] z-50 flex max-h-[84vh] w-[calc(100vw-32px)] -translate-x-1/2 flex-col overflow-hidden rounded-[var(--h-radius)] border border-[var(--h-border)] bg-[var(--h-surface)] text-[var(--h-text)] shadow-[0_16px_48px_rgb(0_0_0/.22)]',
            p.wide ? 'max-w-[560px]' : 'max-w-[480px]',
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--h-border)] px-5 pb-3 pt-4">
            <div>
              <Dialog.Title className="h-display text-[17px] font-bold leading-tight">{p.title}</Dialog.Title>
              {p.description && <Dialog.Description className="mt-1 text-[13px] text-[var(--h-text-muted)]">{p.description}</Dialog.Description>}
            </div>
            <Dialog.Close className="min-h-9 shrink-0 rounded-[var(--h-radius-sm)] px-2 text-[13px] font-semibold text-[var(--h-text-muted)] hover:bg-[var(--h-raised)]">Close</Dialog.Close>
          </div>
          <div className="overflow-y-auto px-5 py-4">{p.children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Section({ title, note, end, children, className, id }: { title: string; note?: React.ReactNode; end?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  const hid = useId();
  return (
    <section aria-labelledby={hid} className={clsx('h-sec', className)} id={id}>
      <div className="h-sechead">
        <h2 id={hid}>{title}</h2>
        {note && <span className="note">{note}</span>}
        {end && <span className="end">{end}</span>}
      </div>
      {children}
    </section>
  );
}

export const card = 'rounded-[var(--h-radius)] border border-[var(--h-border)] bg-[var(--h-surface)]';

/** One aligned row of a setup form: label (and a short note) on the left, the control on the right. */
export function FormRow({ label, note, id, hint, children }: { label: string; note?: string; id?: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="r">
      {id ? <label htmlFor={id} className="k">{label}{note && <span className="sub">{note}</span>}</label>
        : <span className="k">{label}{note && <span className="sub">{note}</span>}</span>}
      <div className="flex min-w-0 flex-col gap-1">
        {children}
        {hint && <p id={id ? `${id}-h` : undefined} className="text-[13px] text-[var(--h-text-muted)]">{hint}</p>}
      </div>
    </div>
  );
}

export function Input({ id, value, onChange, type = 'text', placeholder, inputMode, className, hasHint, autoFocus, invalid }: {
  id: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; className?: string; hasHint?: boolean; autoFocus?: boolean; invalid?: boolean;
}) {
  return (
    <input id={id} type={type} value={value} placeholder={placeholder} inputMode={inputMode} autoFocus={autoFocus} spellCheck={false}
      aria-describedby={hasHint ? `${id}-h` : undefined} aria-invalid={invalid || undefined}
      onChange={(e) => onChange(e.target.value)}
      className={clsx('h-9 max-sm:h-11 w-full min-w-0 rounded-[var(--h-radius-sm)] border border-[var(--h-border-strong)] bg-[var(--h-surface)] px-3 text-[14px] max-sm:text-[16px] text-[var(--h-text)] placeholder:text-[var(--h-text-muted)] aria-[invalid=true]:border-[var(--h-danger)]', className)} />
  );
}
