// PROTOTYPE, throwaway. Direction B: the searchable preset list plus "Enter manually", and the key form after it.
import { forwardRef, useId, useMemo, useRef, useState } from 'react';
import { Search, PencilLine, ChevronRight } from 'lucide-react';
import { presets, errors } from '../../shared/fixtures';
import type { Preset } from '../../shared/types';
import { Result, useFakeTest } from './ui';

const host = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

export const PresetSearch = forwardRef<HTMLInputElement, { onPick: (p: Preset | 'manual') => void; picked?: string }>(
  function PresetSearch({ onPick, picked }, ref) {
    const [q, setQ] = useState('');
    const listRef = useRef<HTMLUListElement>(null);
    const id = useId();
    const shown = useMemo(() => presets.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())), [q]);

    const move = (e: React.KeyboardEvent) => {
      const items = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('ul button'));
      const i = items.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[Math.min(i + 1, items.length - 1)]?.focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); if (i <= 0) (ref as React.RefObject<HTMLInputElement>)?.current?.focus(); else items[i - 1]?.focus(); }
    };

    return (
      <div className="b-group" onKeyDown={move}>
        <div className="b-row" style={{ minHeight: 0, paddingBottom: 8 }}>
          <label htmlFor={id} className="sr-only">Search indexers</label>
          <div className="relative w-full">
            <Search aria-hidden className="absolute left-[10px] top-1/2 -translate-y-1/2 size-4 text-[var(--b-text-muted)]" />
            <input ref={ref} id={id} className="b-input" style={{ paddingLeft: 34 }} placeholder={`Search ${presets.length} indexers`}
              value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" aria-controls={`${id}-list`} />
          </div>
        </div>
        <ul className="b-presets" id={`${id}-list`} ref={listRef} aria-label="Indexers with their settings filled in">
          {shown.map((p) => (
            <li key={p.name}>
              <button type="button" aria-pressed={picked === p.name} onClick={() => onPick(p)}>
                <span>{p.name}</span><span className="host">{host(p.url)}</span>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-2 text-[13px] text-[var(--b-text-muted)]">No indexer called “{q}” in the list. Enter it manually.</li>}
        </ul>
        <ul className="b-presets manual">
          <li>
            <button type="button" aria-pressed={picked === 'manual'} onClick={() => onPick('manual')}>
              <span className="inline-flex items-center gap-2 text-[var(--b-accent-text)] font-medium"><PencilLine aria-hidden className="size-4" />Enter manually</span>
              <ChevronRight aria-hidden className="b-chev" />
            </button>
          </li>
        </ul>
      </div>
    );
  });

/** Key (and URL when manual), then a test search on Save. */
export function IndexerKeyForm({ preset, fails, onDone }: { preset: Preset | 'manual'; fails: boolean; onDone?: () => void }) {
  const t = useFakeTest();
  const manual = preset === 'manual';
  const k = useId();
  const u = useId();
  return (
    <form className="b-group" onSubmit={(e) => { e.preventDefault(); t.run(fails); }}>
      <div className="b-row" style={{ display: 'block' }}>
        <div className="b-field">
          <label htmlFor={u}>Address</label>
          <input id={u} className="b-input" defaultValue={manual ? '' : preset.url} placeholder="https://indexer.example/api" readOnly={!manual} />
          {!manual && <span className="hint">Filled in for {preset.name}. <a href={preset.website} target="_blank" rel="noreferrer">Find your API key on its profile page</a>.</span>}
          {manual && <span className="hint">The indexer's API address, usually ending in /api.</span>}
        </div>
      </div>
      <div className="b-row" style={{ display: 'block' }}>
        <div className="b-field">
          <label htmlFor={k}>API key</label>
          <input id={k} className="b-input" autoComplete="off" spellCheck={false} aria-invalid={t.phase === 'bad'} />
        </div>
      </div>
      <div className="b-formfoot">
        <Result phase={t.phase} ok="Test search worked. The indexer is added and switched on." bad={errors.indexerTest} />
        {t.phase === 'ok' && onDone
          ? <button type="button" className="b-btn" onClick={onDone}>Done</button>
          : <button type="submit" className="b-btn primary" disabled={t.phase === 'testing'}>Save and test search</button>}
      </div>
    </form>
  );
}
