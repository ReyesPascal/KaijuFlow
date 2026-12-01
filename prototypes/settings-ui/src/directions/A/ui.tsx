// PROTOTYPE, throwaway. Direction A "Console": small building blocks.
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Switch as BSwitch } from '@base-ui/react/switch';
import { Combobox } from '@base-ui/react/combobox';
import { CircleCheck, CircleMinus, CircleX, LoaderCircle, Search, TriangleAlert, X } from 'lucide-react';
import type { Preset } from '../../shared/types';

/** Where popups render, so they stay inside the direction's tokens. */
export const PortalCtx = createContext<RefObject<HTMLDivElement | null> | null>(null);

export type Level = 'ok' | 'warn' | 'bad' | 'off' | 'loading';

export function StateIcon({ level, size = 14 }: { level: Level; size?: number }) {
  const p = { size, 'aria-hidden': true, strokeWidth: 2.25 } as const;
  if (level === 'ok') return <CircleCheck {...p} />;
  if (level === 'warn') return <TriangleAlert {...p} />;
  if (level === 'bad') return <CircleX {...p} />;
  if (level === 'loading') return <LoaderCircle {...p} className="a-spin" />;
  return <CircleMinus {...p} />;
}

/** A state always in words; the icon and colour only repeat it. */
export function StateWord({ level, children }: { level: Level; children: ReactNode }) {
  return <span className={`a-state ${level}`}><StateIcon level={level} />{children}</span>;
}

export function Toggle({ checked, onChange, label, hideLabel }: { checked: boolean; onChange: (v: boolean) => void; label: string; hideLabel?: boolean }) {
  return (
    <label className="a-switch-label">
      <BSwitch.Root className="a-switch" checked={checked} onCheckedChange={(v) => onChange(v)} aria-label={hideLabel ? label : undefined}>
        <BSwitch.Thumb className="a-switch-thumb" />
      </BSwitch.Root>
      {!hideLabel && <span>{label}</span>}
    </label>
  );
}

/** Save that tests: shows "Testing…" then the fixture result after ~600 ms, in words, in a live region. */
export type Result = { level: 'ok' | 'bad' | 'loading'; text: string } | null;
export function useFakeTest() {
  const [result, setResult] = useState<Result>(null);
  const t = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(t.current), []);
  const run = (outcome: { level: 'ok' | 'bad'; text: string }, testing = 'Testing…') => {
    setResult({ level: 'loading', text: testing });
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setResult(outcome), 600);
  };
  return { result, setResult, run };
}
export function ResultLine({ result }: { result: Result }) {
  return (
    <span role="status" className={`a-result ${result?.level ?? ''}`}>
      {result && <><StateIcon level={result.level} />{result.text}</>}
    </span>
  );
}

export function Field({ label, hint, error, children, id }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; id: string }) {
  return (
    <div className="a-field">
      <label htmlFor={id}>{label}</label>
      <div>{children}</div>
      {error && <span className="a-err" id={`${id}-err`}>{error}</span>}
      {hint && <span className="a-hint" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}

/** Right-hand drawer. Escape and the close button close it; focus returns to what opened it. */
export function Drawer({ open, onClose, title, children, foot, returnTo }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; foot?: ReactNode; returnTo?: RefObject<HTMLElement | null>;
}) {
  const portal = useContext(PortalCtx);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal container={portal}>
        <Dialog.Backdrop className="a-backdrop" />
        <Dialog.Popup className="a-drawer" finalFocus={returnTo ?? true}>
          <div className="a-drawer-head">
            <Dialog.Title className="a-drawer-title">{title}</Dialog.Title>
            <Dialog.Close className="a-btn quiet" aria-label="Close"><X size={16} aria-hidden />Close</Dialog.Close>
          </div>
          <div className="a-drawer-body">{children}</div>
          {foot && <div className="a-drawer-foot">{foot}</div>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Searchable list of indexer presets. `/` focuses it (handled by the page). */
export function PresetSearch({ presets, onPick, inputRef, label = 'Find your indexer' }: {
  presets: Preset[]; onPick: (p: Preset) => void; inputRef?: RefObject<HTMLInputElement | null>; label?: string;
}) {
  const portal = useContext(PortalCtx);
  const id = useId();
  return (
    <Combobox.Root items={presets} itemToStringLabel={(p: Preset) => p.name} onValueChange={(p: Preset | null) => { if (p) onPick(p); }}>
      <div className="a-field">
        <label htmlFor={id} className="a-label">{label}</label>
        <div className="a-cb-group">
          <Search size={14} aria-hidden className="a-cb-icon" />
          <Combobox.Input id={id} ref={inputRef} className="a-input" placeholder={`Type a name, e.g. ${presets[0]?.name ?? ''}`} />
        </div>
        <span className="a-hint">{presets.length} known indexers. Their address is filled in; you add only your API key.</span>
      </div>
      <Combobox.Portal container={portal}>
        <Combobox.Positioner sideOffset={4} align="start">
          <Combobox.Popup className="a-cb-popup">
            <Combobox.Empty className="a-cb-empty">No known indexer by that name. Use “Enter manually”.</Combobox.Empty>
            <Combobox.List>
              {(p: Preset) => (
                <Combobox.Item key={p.name} value={p} className="a-cb-item">
                  <span>{p.name}</span>
                  <small>{new URL(p.url).hostname}</small>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

/** `/` focuses the page's search unless the person is typing. Leaves arrows alone. */
export function useSlashFocus(ref: RefObject<HTMLInputElement | null>, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      e.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [ref, enabled]);
}
