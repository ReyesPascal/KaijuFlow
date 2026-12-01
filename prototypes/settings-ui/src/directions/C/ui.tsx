// PROTOTYPE, throwaway. Direction C: small shared parts (tags, messages, fake save, switch, preset finder).
import { useEffect, useRef, useState } from 'react';
import { Switch } from '@base-ui/react/switch';
import { CircleCheck, CircleAlert, LoaderCircle } from 'lucide-react';
import { presets } from '../../shared/fixtures';
import type { Preset } from '../../shared/types';

export type Tone = 'ok' | 'warn' | 'bad' | 'plain';

export function Tag({ tone = 'plain', children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className="c-tag" data-tone={tone}>{children}</span>;
}

export function Msg({ tone, title, children }: { tone: 'ok' | 'bad'; title: string; children?: React.ReactNode }) {
  const Icon = tone === 'ok' ? CircleCheck : CircleAlert;
  return (
    <div className="c-msg" data-tone={tone}>
      <Icon size={18} aria-hidden />
      <div><strong>{title}</strong>{children ? <> {children}</> : null}</div>
    </div>
  );
}

export type SaveState = { phase: 'idle' | 'saving' | 'ok' | 'bad'; text?: string };

/** Fake a save that tests: after ~600 ms, show the fixture result. */
export function useFakeSave(initial: SaveState = { phase: 'idle' }) {
  const [s, setS] = useState<SaveState>(initial);
  const t = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(t.current), []);
  const run = (result: () => SaveState) => {
    setS({ phase: 'saving' });
    t.current = window.setTimeout(() => setS(result()), 600);
  };
  return [s, run, setS] as const;
}

export function SaveButton({ s, children, primary }: { s: SaveState; children: React.ReactNode; primary?: boolean }) {
  const busy = s.phase === 'saving';
  return (
    <button type="submit" className={`c-btn ${primary ? 'c-btn-primary' : 'c-btn-secondary'}`} aria-busy={busy}>
      {busy ? <><LoaderCircle size={18} className="c-spin" aria-hidden /> Testing…</> : children}
    </button>
  );
}

/** The result line under a form, announced without moving focus. */
export function SaveResult({ s, okTitle }: { s: SaveState; okTitle: string }) {
  return (
    <div role="status" aria-live="polite">
      {s.phase === 'ok' && <Msg tone="ok" title={okTitle}>{s.text}</Msg>}
      {s.phase === 'bad' && <Msg tone="bad" title="Not saved.">{s.text}</Msg>}
    </div>
  );
}

export function OnSwitch({ checked, onChange, labelledBy }: { checked: boolean; onChange: (v: boolean) => void; labelledBy: string }) {
  return (
    <Switch.Root className="c-switch" checked={checked} onCheckedChange={(v) => onChange(v)} aria-labelledby={labelledBy}>
      <Switch.Thumb className="c-switch-thumb" />
    </Switch.Root>
  );
}

/** Searchable list of indexer presets, plus "Enter manually". Arrow keys move inside the list. */
export function PresetFinder({ onPick, onManual, inputRef, id }: {
  onPick: (p: Preset) => void; onManual: () => void; inputRef?: React.RefObject<HTMLInputElement | null>; id: string;
}) {
  const [q, setQ] = useState('');
  const listRef = useRef<HTMLUListElement>(null);
  const shown = presets.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const move = (e: React.KeyboardEvent, from: number) => {
    const btns = [...(listRef.current?.querySelectorAll('button') ?? [])];
    if (e.key === 'ArrowDown') { e.preventDefault(); btns[Math.min(from + 1, btns.length - 1)]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (from <= 0) inputRef?.current?.focus(); else btns[from - 1]?.focus(); }
  };
  return (
    <div className="c-finder">
      <label className="c-label" htmlFor={id}>Find your indexer</label>
      <span className="c-hint" id={`${id}-hint`}>{presets.length} popular indexers, with their addresses filled in. Press / to search.</span>
      <input ref={inputRef} id={id} type="search" className="c-input c-input-mid" value={q} autoComplete="off"
        aria-describedby={`${id}-hint`} aria-controls={`${id}-list`} placeholder="Type a name"
        onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => move(e, -1)} />
      <ul className="c-presets" id={`${id}-list`} ref={listRef} aria-label="Indexers">
        {shown.map((p, i) => (
          <li key={p.name}><button type="button" onClick={() => onPick(p)} onKeyDown={(e) => move(e, i)}>{p.name}</button></li>
        ))}
      </ul>
      <p className="c-p c-muted" role="status" aria-live="polite" style={{ marginTop: 8 }}>
        {shown.length === 0 ? <>No popular indexer is called “{q}”. </> : null}
        Not in the list? <button type="button" className="c-linkbtn" onClick={onManual}>Enter it manually</button>
      </p>
    </div>
  );
}

/** Focus the given input when "/" is pressed outside a text field. */
export function useSlashFocus(ref: React.RefObject<HTMLInputElement | null>, before?: () => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (e.key !== '/' || typing || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      before?.();
      window.setTimeout(() => ref.current?.focus(), 0);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });
}

/** Escape inside an inline panel closes it and returns focus to what opened it. */
export function escCloses(close: () => void, back: React.RefObject<HTMLElement | null>) {
  return (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); window.setTimeout(() => back.current?.focus(), 0); }
  };
}
