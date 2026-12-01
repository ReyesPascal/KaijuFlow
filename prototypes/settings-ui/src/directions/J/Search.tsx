// PROTOTYPE, throwaway. Variant J: the search box at the top of the content (D's search, without the keyboard-first chrome).
// Click it, or press / or Ctrl+K anywhere, to focus it. Results drop down grouped; ↑ ↓ move, Enter or click goes there, Esc closes.
import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Search as SearchIcon } from 'lucide-react';
import { indexers, pages } from '../../shared/fixtures';

export type Target = { page: (typeof pages)[number] | 'Setup'; at?: string };
type Hit = { id: string; group: 'Pages' | 'Indexers' | 'Settings' | 'Actions'; label: string; detail?: string; to: Target };

const HITS: Hit[] = [
  ...pages.map((p) => ({ id: `p-${p}`, group: 'Pages' as const, label: p, to: { page: p } })),
  { id: 'p-setup', group: 'Pages', label: 'Setup', detail: 'Step 2 of 3, Connect', to: { page: 'Setup' } },
  ...indexers.map((ix) => ({ id: `i-${ix.id}`, group: 'Indexers' as const, label: ix.name, detail: ix.message, to: { page: 'Indexers' as const, at: ix.id } })),
  { id: 's-provider', group: 'Settings', label: 'Usenet provider', detail: 'Server, login, connections', to: { page: 'Setup', at: 'provider' } },
  { id: 's-tmdb', group: 'Settings', label: 'TMDB key', detail: 'Indexers, title lookups', to: { page: 'Indexers', at: 'tmdb' } },
  { id: 's-tvdb', group: 'Settings', label: 'TVDB key and PIN', detail: 'Indexers, title lookups, optional', to: { page: 'Indexers', at: 'tvdb' } },
  { id: 's-proxy', group: 'Settings', label: 'Indexer proxy', detail: 'Indexers, Advanced', to: { page: 'Indexers', at: 'proxy' } },
  { id: 's-play', group: 'Settings', label: 'Play entry wording', detail: 'Playback', to: { page: 'Playback' } },
  { id: 'a-add', group: 'Actions', label: 'Add indexer', to: { page: 'Indexers', at: 'add' } },
  { id: 'a-cache', group: 'Actions', label: 'Clear cache', detail: 'Status', to: { page: 'Status', at: 'cache' } },
  { id: 'a-update', group: 'Actions', label: 'How to update to 0.9.2', detail: 'Status', to: { page: 'Status', at: 'version' } },
];

export function SearchBox({ go }: { go: (t: Target) => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return HITS.filter((h) => h.group !== 'Indexers' || h.to.at === 'ng');
    return HITS.filter((h) => words.every((w) => `${h.label} ${h.detail ?? ''} ${h.group}`.toLowerCase().includes(w)));
  }, [q]);
  const a = Math.min(at, Math.max(0, list.length - 1));

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); setOpen(true); }
      else if (e.key === '/' && !typing && !document.querySelector('[role=dialog]')) { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', on);
    document.addEventListener('mousedown', out);
    return () => { window.removeEventListener('keydown', on); document.removeEventListener('mousedown', out); };
  }, []);

  const pick = (h?: Hit) => {
    if (!h) return;
    setOpen(false); setQ(''); setAt(0);
    input.current?.blur();
    go(h.to);
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt((a + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === 'Enter' && open) { e.preventDefault(); pick(list[a]); }
    else if (e.key === 'Escape') { if (open) { e.stopPropagation(); setOpen(false); } else { setQ(''); input.current?.blur(); } }
  };

  let last = '';
  return (
    <div ref={box} className="relative w-full max-w-[520px]">
      <label htmlFor="j-search" className="sr-only">Search pages, indexers and settings</label>
      <SearchIcon aria-hidden size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--j-text-muted)]" />
      <input
        id="j-search" ref={input} value={q} autoComplete="off" spellCheck={false}
        placeholder="Search pages, indexers, settings…"
        onChange={(e) => { setQ(e.target.value); setOpen(true); setAt(0); }}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={key}
        role="combobox" aria-expanded={open} aria-controls="j-search-list" aria-autocomplete="list"
        aria-activedescendant={open && list[a] ? `j-hit-${list[a].id}` : undefined}
        className="h-10 w-full rounded-[var(--j-radius-sm)] border border-[var(--j-border-strong)] bg-[var(--j-surface)] pl-9 pr-3 text-[15px] placeholder:text-[var(--j-text-muted)]"
      />
      {open && (
        <ul id="j-search-list" role="listbox" aria-label="Search results" tabIndex={-1}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-[60vh] overflow-y-auto rounded-[var(--j-radius)] border border-[var(--j-border)] bg-[var(--j-surface)] p-1.5 shadow-[0_12px_32px_rgb(0_0_0/.18)]">
          {list.length === 0 && <li role="presentation" className="px-3 py-3 text-[var(--j-text-muted)]">Nothing matches “{q}”.</li>}
          {list.map((h, i) => {
            const head = h.group !== last ? h.group : null;
            last = h.group;
            return (
              <li key={h.id} role="presentation">
                {head && <div role="presentation" className="px-3 pb-1 pt-2.5 text-[13px] font-semibold text-[var(--j-text-muted)]">{head}</div>}
                <div id={`j-hit-${h.id}`} role="option" aria-selected={i === a}
                  onMouseMove={() => setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)}
                  className={clsx('flex min-h-10 cursor-pointer items-center gap-3 rounded-[var(--j-radius-sm)] px-3', i === a && 'bg-[var(--j-raised)]')}>
                  <span className="font-medium">{h.label}</span>
                  {h.detail && <span className="min-w-0 truncate text-[13px] text-[var(--j-text-muted)]">{h.detail}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
