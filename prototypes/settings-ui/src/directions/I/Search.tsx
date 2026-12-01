// PROTOTYPE, throwaway. Variant I: the search box in the top bar (after D's palette, without its keyboard-first chrome).
// Click it, press / or Ctrl+K; results drop down grouped (Pages, Indexers, Settings, Actions); ↑ ↓ move, Enter goes, Esc closes.
import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Search as SearchIcon } from 'lucide-react';

export type Group = 'Pages' | 'Indexers' | 'Settings' | 'Actions';
export interface Cmd { id: string; group: Group; label: string; detail?: string; run: () => void }
const ORDER: Group[] = ['Pages', 'Indexers', 'Settings', 'Actions'];

function typing(t: EventTarget | null) {
  const e = t as HTMLElement | null;
  return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable);
}

export function TopSearch({ cmds, className }: { cmds: Cmd[]; className?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const k = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      const slash = e.key === '/' && !typing(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!k && !slash) return;
      if (document.querySelector('[data-direction="I"] [role="dialog"]')) return; // a dialog owns the keys
      e.preventDefault();
      input.current?.focus();
      setOpen(true);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = cmds.filter((c) => words.every((w) => `${c.group} ${c.label} ${c.detail ?? ''}`.toLowerCase().includes(w)));
    const shown = words.length ? hit : hit.filter((c) => c.group === 'Pages' || c.group === 'Actions');
    return ORDER.flatMap((g) => shown.filter((c) => c.group === g)).slice(0, 12);
  }, [q, cmds]);
  const at = Math.min(active, Math.max(0, list.length - 1));

  const run = (c?: Cmd) => {
    if (!c) return;
    setOpen(false); setQ(''); setActive(0);
    c.run();
    // A jump to a page moves focus to its title; an action that opened a dialog has already taken focus.
    window.setTimeout(() => {
      if (document.activeElement === input.current) {
        (document.querySelector('[data-direction="I"] main h1') as HTMLElement | null)?.focus();
      }
    }, 60);
  };

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((at + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((at - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(list[at]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (open) setOpen(false); else setQ(''); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div ref={box} className={clsx('relative', className)}
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <label htmlFor="i-search" className="sr-only">Search pages, indexers and settings</label>
      <SearchIcon aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--i-text-muted)]" />
      <input
        id="i-search" ref={input} value={q} autoComplete="off" spellCheck={false}
        placeholder="Search pages, indexers, settings…"
        role="combobox" aria-expanded={open} aria-controls="i-search-list" aria-autocomplete="list"
        aria-activedescendant={open && list[at] ? `i-sr-${list[at].id}` : undefined}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }} onKeyDown={key}
        className="h-10 w-full rounded-[var(--i-radius-sm)] border border-[var(--i-border-strong)] bg-[var(--i-bg)] pl-9 pr-3 text-[15px] text-[var(--i-text)] placeholder:text-[var(--i-text-muted)]"
      />
      {open && (
        <div className="i-pop absolute right-0 top-[calc(100%+6px)] z-50 w-full min-w-[min(380px,calc(100vw-32px))] overflow-hidden rounded-[var(--i-radius)] border border-[var(--i-border)] bg-[var(--i-surface)] shadow-[0_12px_32px_rgb(0_0_0/.18)]">
          <ul id="i-search-list" role="listbox" tabIndex={-1} aria-label="Search results" className="max-h-[60vh] overflow-y-auto py-1.5">
            {list.length === 0 && <li role="presentation" className="px-4 py-3 text-[var(--i-text-muted)]">Nothing matches “{q}”.</li>}
            {ORDER.map((g) => {
              const items = list.filter((c) => c.group === g);
              if (!items.length) return null;
              return (
                <li key={g} role="presentation">
                  <div role="presentation" className="px-4 pb-1 pt-2.5 text-[13px] font-semibold text-[var(--i-text-muted)]">{g}</div>
                  <ul role="group" aria-label={g}>
                    {items.map((c) => {
                      const i = list.indexOf(c);
                      return (
                        <li key={c.id} id={`i-sr-${c.id}`} role="option" aria-selected={i === at}
                          onMouseDown={(e) => e.preventDefault()} onMouseMove={() => setActive(i)} onClick={() => run(c)}
                          className={clsx('mx-1.5 flex min-h-10 cursor-pointer items-center justify-between gap-4 rounded-[var(--i-radius-sm)] px-2.5',
                            i === at && 'bg-[var(--i-raised)]')}>
                          <span className="font-medium">{c.label}</span>
                          {c.detail && <span className="truncate text-[13px] text-[var(--i-text-muted)]">{c.detail}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
