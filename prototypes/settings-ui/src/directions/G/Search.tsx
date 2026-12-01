// PROTOTYPE, throwaway. Direction G: one search box at the top of the content.
// Click it, press `/` or Ctrl+K; results drop down grouped (Pages, Indexers, Settings, Actions); ↑ ↓ and Enter, or click.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Search } from 'lucide-react';

export interface Hit { id: string; group: 'Pages' | 'Indexers' | 'Settings' | 'Actions'; label: string; detail?: string; run: () => void }
const ORDER: Hit['group'][] = ['Pages', 'Indexers', 'Settings', 'Actions'];

export function SearchBox({ hits }: { hits: Hit[] }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable;
      const ctrlK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
      if (ctrlK || (e.key === '/' && !typing && !e.altKey && !e.ctrlKey && !e.metaKey)) {
        if (t.closest('[role=dialog]')) return;
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  // Ordered by group, then filtered by every typed word.
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return ORDER.flatMap((g) => hits.filter((h) => h.group === g && words.every((w) => `${h.group} ${h.label} ${h.detail ?? ''}`.toLowerCase().includes(w))));
  }, [q, hits]);
  const at = Math.min(active, Math.max(0, list.length - 1));

  const run = (h?: Hit) => {
    if (!h) return;
    setOpen(false); setQ(''); setActive(0);
    input.current?.blur();
    h.run();
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setOpen(true); else setActive((at + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((at - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); run(list[at]); }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); } else if (q) setQ(''); }
  };

  return (
    <div className="relative w-full max-w-[480px]">
      <label htmlFor={id} className="sr-only">Search pages, indexers and settings</label>
      <Search aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--g-text-muted)]" />
      <input
        id={id}
        ref={input}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(0); }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={key}
        placeholder="Search pages, indexers, settings…"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && list[at] ? `${id}-${list[at].id}` : undefined}
        autoComplete="off"
        spellCheck={false}
        className="h-10 w-full rounded-[var(--g-radius-sm)] border border-[var(--g-border-strong)] bg-[var(--g-surface)] pl-9 pr-3 text-[15px] text-[var(--g-text)] placeholder:text-[var(--g-text-muted)]"
      />
      {open && (
        <div className="g-pop absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-[min(420px,70vh)] overflow-y-auto rounded-[var(--g-radius)] border border-[var(--g-border)] bg-[var(--g-surface)] py-1.5 shadow-[0_12px_32px_rgb(0_0_0/.18)]">
          <ul id={`${id}-list`} role="listbox" aria-label="Results">
            {list.length === 0 && <li role="presentation" className="px-4 py-3 text-[var(--g-text-muted)]">Nothing matches “{q}”.</li>}
            {ORDER.map((g) => {
              const inGroup = list.filter((h) => h.group === g);
              if (!inGroup.length) return null;
              return (
                <li key={g} role="presentation">
                  <div aria-hidden className="px-4 pb-1 pt-2.5 text-[13px] font-semibold text-[var(--g-text-muted)]">{g}</div>
                  <ul role="group" aria-label={g}>
                    {inGroup.map((h) => {
                      const i = list.indexOf(h);
                      return (
                        <li
                          key={h.id}
                          id={`${id}-${h.id}`}
                          role="option"
                          aria-selected={i === at}
                          onMouseDown={(e) => e.preventDefault()}
                          onMouseMove={() => setActive(i)}
                          onClick={() => run(h)}
                          className={clsx('mx-1.5 flex min-h-10 cursor-pointer items-center justify-between gap-4 rounded-[var(--g-radius-sm)] px-2.5',
                            i === at && 'bg-[var(--g-accent-soft)]')}
                        >
                          <span className="font-medium">{h.label}</span>
                          {h.detail && <span className="truncate text-[13px] text-[var(--g-text-muted)]">{h.detail}</span>}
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
