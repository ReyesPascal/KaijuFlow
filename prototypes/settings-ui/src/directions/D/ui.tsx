// PROTOTYPE, throwaway. Direction D's small parts: keycaps, state words, buttons, fields, lists.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Switch } from '@base-ui/react/switch';
import { CircleCheck, CircleAlert, CircleX, CircleMinus, LoaderCircle } from 'lucide-react';

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? '⌘' : 'Ctrl';

/** A key, drawn as a keycap. Several keys in sequence: <Keys k={['G','S']} />. */
export function Keys({ k, label }: { k: string[]; label?: string }) {
  return (
    <span className="d-keys" aria-hidden={label ? undefined : true} aria-label={label}>
      {k.map((x, i) => <kbd key={i} className="d-kbd">{x}</kbd>)}
    </span>
  );
}

export type Tone = 'ok' | 'warn' | 'bad' | 'off' | 'busy';
const ICON = { ok: CircleCheck, warn: CircleAlert, bad: CircleX, off: CircleMinus, busy: LoaderCircle };

/** State always in words; the icon only repeats it. */
export function State({ tone, children }: { tone: Tone; children: ReactNode }) {
  const I = ICON[tone];
  return (
    <span className={`d-state d-tone-${tone}`}>
      <I size={14} strokeWidth={2} aria-hidden className={tone === 'busy' ? 'd-spin' : undefined} />
      <span>{children}</span>
    </span>
  );
}

export function Button({ kind = 'plain', hint, children, ...rest }:
  { kind?: 'primary' | 'plain' | 'quiet' | 'danger'; hint?: string[] } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`d-btn d-btn-${kind} ${rest.className ?? ''}`}>
      <span>{children}</span>
      {hint && <Keys k={hint} />}
    </button>
  );
}

export function Field({ label, hint, children, id }: { label: string; hint?: ReactNode; children: ReactNode; id: string }) {
  return (
    <div className="d-field">
      <label htmlFor={id} className="d-label">{label}</label>
      {children}
      {hint && <p className="d-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <div className="d-toggle">
      <Switch.Root id={id} checked={checked} onCheckedChange={(v) => onChange(v)} className="d-switch" aria-label={label}>
        <Switch.Thumb className="d-switch-thumb" />
      </Switch.Root>
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

/** Save that tests: "Testing…" for ~600 ms, then the result in words, kept until the next try. */
export function useTest() {
  const [s, setS] = useState<{ phase: 'idle' | 'busy' | 'ok' | 'bad'; text: string }>({ phase: 'idle', text: '' });
  const t = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  const run = (result: () => { ok: boolean; text: string }, busy = 'Testing…') => {
    setS({ phase: 'busy', text: busy });
    clearTimeout(t.current);
    t.current = window.setTimeout(() => { const r = result(); setS({ phase: r.ok ? 'ok' : 'bad', text: r.text }); }, 600);
  };
  return { ...s, run, reset: () => setS({ phase: 'idle', text: '' }) };
}

export function TestResult({ phase, text }: { phase: string; text: string }) {
  return (
    <p role="status" className="d-result">
      {phase === 'busy' && <State tone="busy">{text}</State>}
      {phase === 'ok' && <State tone="ok">{text}</State>}
      {phase === 'bad' && <State tone="bad">{text}</State>}
    </p>
  );
}

/** Master list: ↑ ↓ (or j k) move and select, Home/End jump; Tab leaves to the detail pane. */
export function MasterList<T extends { id: string }>({ items, selected, onSelect, label, render }:
  { items: T[]; selected: string; onSelect: (id: string) => void; label: string; render: (it: T, on: boolean) => ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const move = (e: React.KeyboardEvent, i: number) => {
    let n = -1;
    if (e.key === 'ArrowDown' || e.key === 'j') n = Math.min(items.length - 1, i + 1);
    else if (e.key === 'ArrowUp' || e.key === 'k') n = Math.max(0, i - 1);
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = items.length - 1;
    if (n < 0) return;
    e.preventDefault();
    onSelect(items[n].id);
    ref.current?.querySelectorAll<HTMLButtonElement>('button[data-row]')[n]?.focus();
  };
  const sel = items.some((x) => x.id === selected) ? selected : items[0]?.id;
  return (
    <ul ref={ref} className="d-list" aria-label={label}>
      {items.map((it, i) => (
        <li key={it.id}>
          <button type="button" data-row className="d-row" aria-current={it.id === selected ? 'true' : undefined}
            tabIndex={it.id === sel ? 0 : -1} onClick={() => onSelect(it.id)} onKeyDown={(e) => move(e, i)}>
            {render(it, it.id === selected)}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return <div className="d-skel" aria-hidden>{Array.from({ length: lines }, (_, i) => <span key={i} style={{ width: `${Math.max(24, 88 - i * 13)}%` }} />)}</div>;
}
