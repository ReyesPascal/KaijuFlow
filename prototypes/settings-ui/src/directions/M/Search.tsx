// PROTOTYPE, throwaway. Direction M/F: D's search, as a plain search box in the top bar.
// Click it, press `/` or Ctrl+K (⌘K) to focus; results drop down grouped; ↑ ↓ move, Enter or click goes there, Escape closes.
// No key hints in the UI.
import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Search as SearchIcon } from 'lucide-react';
import { inputCls } from './ui';

export interface Hit { id: string; group: 'Pages' | 'Indexers' | 'Settings' | 'Actions'; label: string; detail?: string; run: () => void }
const ORDER: Hit['group'][] = ['Pages', 'Indexers', 'Settings', 'Actions'];

export function TopSearch({ hits, className }: { hits: Hit[]; className?: string }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); input.current?.focus(); setOpen(true); }
      else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (document.querySelector('[data-m-dialog-open]')) return;
        e.preventDefault(); input.current?.focus(); setOpen(true);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const m = hits.filter((h) => words.every((w) => `${h.group} ${h.label} ${h.detail ?? ''}`.toLowerCase().includes(w)));
    return ORDER.flatMap((g) => m.filter((h) => h.group === g));
  }, [q, hits]);
  const cur = Math.min(at, Math.max(0, list.length - 1));

  useEffect(() => {
    listRef.current?.querySelector(`#m-hit-${list[cur]?.id}`)?.scrollIntoView({ block: 'nearest' });
  }, [cur, list]);

  const go = (h?: Hit) => {
    if (!h) return;
    setOpen(false); setQ(''); setAt(0);
    input.current?.blur();
    h.run();
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setOpen(true); setAt((cur + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setAt((cur - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(list[cur]); }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); setOpen(false); } else if (q) setQ(''); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation();
  };

  const show = open;
  return (
    <div className={clsx('relative', className)}>
      <label htmlFor="m-search" className="sr-only">Search pages, indexers and settings</label>
      <SearchIcon aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--m-text-muted)]" />
      <input
        id="m-search" ref={input} value={q} autoComplete="off" spellCheck={false}
        placeholder="Search pages, indexers, settings…"
        role="combobox" aria-expanded={show} aria-controls="m-search-list" aria-autocomplete="list"
        aria-activedescendant={show && list[cur] ? `m-hit-${list[cur].id}` : undefined}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }}
        onKeyDown={key}
        className={clsx(inputCls, 'h-10 pl-9')}
      />
      {show && (
        <div ref={listRef} id="m-search-list" role="listbox" aria-label="Search results"
          className="absolute right-0 top-[calc(100%+6px)] z-40 max-h-[min(440px,70vh)] w-full min-w-[min(380px,calc(100vw-32px))] overflow-y-auto rounded-[var(--m-radius)] border border-[var(--m-border)] bg-[var(--m-surface)] py-1.5 text-[var(--m-text)] shadow-[0_12px_32px_rgb(0_0_0/.2)]"
          onMouseDown={(e) => e.preventDefault()}>
          {list.length === 0 && <p className="px-4 py-3 text-[var(--m-text-muted)]">Nothing matches “{q}”.</p>}
          {ORDER.map((g) => {
            const items = list.filter((h) => h.group === g);
            if (!items.length) return null;
            return (
              <div key={g} role="group" aria-labelledby={`m-hg-${g}`}>
                <div id={`m-hg-${g}`} role="presentation" className="px-4 pb-1 pt-2.5 text-[13px] font-semibold text-[var(--m-text-muted)]">{g}</div>
                {items.map((h) => {
                  const i = list.indexOf(h);
                  return (
                    <div key={h.id} id={`m-hit-${h.id}`} role="option" aria-selected={i === cur}
                      onMouseMove={() => setAt(i)} onClick={() => go(h)}
                      className={clsx('mx-1.5 flex min-h-10 cursor-pointer flex-col justify-center rounded-[var(--m-radius-sm)] px-2.5 py-1.5', i === cur && 'bg-[var(--m-raised)]')}>
                      <span className="font-semibold">{h.label}</span>
                      {h.detail && <span className="text-[13px] text-[var(--m-text-muted)]">{h.detail}</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
