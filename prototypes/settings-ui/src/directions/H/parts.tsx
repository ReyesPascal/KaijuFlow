// PROTOTYPE, throwaway. Direction H: pieces used by both Indexers and Connect.
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import type { Preset } from '../../shared/types';
import { presets } from '../../shared/fixtures';

/** Say where a link goes, not just which site. */
function linkLabel(url: string) {
  const u = new URL(url); const site = u.hostname.replace('www.', '');
  if (/settings\/api/.test(u.pathname)) return `API settings on ${site}`;
  if (/api-information/.test(u.pathname)) return `Key form on ${site}`;
  if (/signup|register/.test(u.pathname)) return `Sign up on ${site}`;
  return `Open ${site}`;
}

/** A numbered walkthrough: numbers only because it is a real sequence. */
export function Steps({ steps }: { steps: { text: string; link?: string }[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {steps.map((s, i) => (
        <li key={s.text} className="grid grid-cols-[24px_minmax(0,1fr)] gap-3">
          <span aria-hidden className="h-display flex size-6 items-center justify-center rounded-full border border-[var(--h-border-strong)] text-[13px] font-bold tabular-nums">{i + 1}</span>
          <span className="pt-[2px]">
            {s.text}
            {s.link && (
              <>
                {' '}
                <a href={s.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-[var(--h-accent-text)] underline decoration-1 underline-offset-[3px] hover:decoration-2">
                  {linkLabel(s.link)}
                  <ExternalLink aria-hidden size={13} />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Searchable list of indexer presets, plus "Enter manually". `/` focuses the search. */
export function PresetPicker({ onPick, onManual, autoFocus, slashFocus = false }: {
  onPick: (p: Preset) => void; onManual: () => void; autoFocus?: boolean; slashFocus?: boolean;
}) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const shown = presets.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));

  useEffect(() => {
    if (!slashFocus) return;
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !(t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [slashFocus]);

  const move = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(list.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? items[Math.min(i + 1, items.length - 1)] : i <= 0 ? input.current : items[i - 1];
    if (next) { e.preventDefault(); e.stopPropagation(); next.focus(); }
  };

  return (
    <div className="flex flex-col gap-3" onKeyDown={move}>
      <div className="relative">
        <label htmlFor="h-preset-q" className="sr-only">Search indexers</label>
        <Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--h-text-muted)]" />
        <input
          id="h-preset-q"
          ref={input}
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search indexers"
          aria-describedby="h-preset-hint"
          className="h-9 max-sm:h-11 w-full rounded-[var(--h-radius-sm)] border border-[var(--h-border-strong)] bg-[var(--h-surface)] pl-9 pr-3 text-[14px] max-sm:text-[16px] placeholder:text-[var(--h-text-muted)]"
        />
      </div>
      <p id="h-preset-hint" className="text-[13px] text-[var(--h-text-muted)]">Address and settings are filled in. You only paste your API key.</p>
      <ul ref={list} aria-label="Indexers you can add" className="flex max-h-[260px] flex-col overflow-y-auto rounded-[var(--h-radius-sm)] border border-[var(--h-border)]">
        {shown.map((p) => (
          <li key={p.name} className="border-b border-[var(--h-border)] last:border-b-0">
            <button type="button" onClick={() => onPick(p)} className="flex min-h-9 max-sm:min-h-11 w-full items-center justify-between gap-3 px-3 text-left hover:bg-[var(--h-raised)] focus-visible:-outline-offset-2">
              <span className="font-medium">{p.name}</span>
              <span className="truncate text-[13px] text-[var(--h-text-muted)]">{new URL(p.url).hostname}</span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="px-3.5 py-3 text-[var(--h-text-muted)]">No indexer called “{q}” in the list.</li>}
      </ul>
      <button type="button" onClick={onManual} className="self-start text-[14px] font-semibold text-[var(--h-accent-text)] underline decoration-1 underline-offset-[3px] hover:decoration-2 min-h-8 max-sm:min-h-11">
        Not in the list? Enter it manually
      </button>
    </div>
  );
}
