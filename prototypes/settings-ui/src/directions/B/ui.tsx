// PROTOTYPE, throwaway. Direction B: small building blocks (status words, grouped list, switch, sheet).
import { createContext, useContext, useRef, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Switch as BSwitch } from '@base-ui/react/switch';
import { CircleCheck, TriangleAlert, OctagonX, CircleMinus, LoaderCircle } from 'lucide-react';

export type Tone = 'ok' | 'warn' | 'bad' | 'off' | 'wait';

const ICON = { ok: CircleCheck, warn: TriangleAlert, bad: OctagonX, off: CircleMinus, wait: LoaderCircle } as const;

/** A state always in words; the shape and colour only repeat it. */
export function State({ tone, children, wrap }: { tone: Tone; children: React.ReactNode; wrap?: boolean }) {
  const I = ICON[tone];
  return (
    <span className={`b-state ${tone}${wrap ? ' wrap' : ''}`}>
      <I aria-hidden className={tone === 'wait' ? 'animate-spin motion-reduce:animate-none' : ''} />
      <span>{children}</span>
    </span>
  );
}

export function Group({ title, foot, children, id }: { title?: string; foot?: React.ReactNode; children: React.ReactNode; id?: string }) {
  const hid = id ? `${id}-h` : undefined;
  return (
    <section className="b-section" aria-labelledby={hid}>
      {title && <h2 id={hid}>{title}</h2>}
      <div className="b-group">{children}</div>
      {foot && <p className="b-gfoot">{foot}</p>}
    </section>
  );
}

export function Row({ label, detail, value, top, stack }: {
  label: React.ReactNode; detail?: React.ReactNode; value?: React.ReactNode; top?: boolean; stack?: boolean;
}) {
  return (
    <div className={`b-row${top ? ' top' : ''}${stack ? ' stack' : ''}`}>
      <div className="b-row-label">
        <span className="t">{label}</span>
        {detail && <span className="d">{detail}</span>}
      </div>
      {value !== undefined && <div className="b-row-value">{value}</div>}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <BSwitch.Root className="b-switch" checked={checked} onCheckedChange={onChange} aria-label={label}>
      <BSwitch.Thumb className="b-switch-thumb" />
    </BSwitch.Root>
  );
}

/** Where sheets portal to, so they stay inside [data-direction=B] and get its tokens. */
export const PortalCtx = createContext<HTMLElement | null>(null);

export function Sheet({ open, onOpenChange, title, description, children, foot, initialFocus, finalFocus }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string;
  children: React.ReactNode; foot?: React.ReactNode; initialFocus?: React.RefObject<HTMLElement | null>; finalFocus?: React.RefObject<HTMLElement | null>;
}) {
  const container = useContext(PortalCtx);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="b-scrim" />
        <Dialog.Popup className="b-sheet" initialFocus={initialFocus} finalFocus={finalFocus}>
          <div className="b-sheet-head">
            <Dialog.Title>{title}</Dialog.Title>
            {description && <Dialog.Description>{description}</Dialog.Description>}
          </div>
          <div className="b-sheet-body">{children}</div>
          {foot && <div className="b-sheet-foot">{foot}</div>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export const SheetClose = Dialog.Close;

/** Fake "Save and test": answers after ~600 ms with the fixture result. */
export function useFakeTest() {
  const [phase, setPhase] = useState<'idle' | 'testing' | 'ok' | 'bad'>('idle');
  const t = useRef<number | undefined>(undefined);
  const run = (fails: boolean) => {
    window.clearTimeout(t.current);
    setPhase('testing');
    t.current = window.setTimeout(() => setPhase(fails ? 'bad' : 'ok'), 600);
  };
  return { phase, run, reset: () => setPhase('idle') };
}

/** The result line beside a Save button, announced without moving focus. */
export function Result({ phase, ok, bad, idle }: { phase: 'idle' | 'testing' | 'ok' | 'bad'; ok: string; bad: string; idle?: React.ReactNode }) {
  return (
    <div className="b-result" role="status" aria-live="polite">
      {phase === 'testing' && <State tone="wait">Testing…</State>}
      {phase === 'ok' && <State tone="ok" wrap>{ok}</State>}
      {phase === 'bad' && <State tone="bad" wrap>{bad}</State>}
      {phase === 'idle' && idle}
    </div>
  );
}
