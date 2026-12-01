// PROTOTYPE, throwaway. Variant H: D's search, as a plain box in the top bar (no palette, no key hints).
// Click it, `/` or Ctrl+K focuses it; results drop down grouped; ↑ ↓ move, Enter goes, Esc closes.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';

export interface Hit { id: string; group: 'Pages' | 'Indexers' | 'Settings' | 'Actions'; label: string; detail?: string; words?: string; run: () => void }
const ORDER: Hit['group'][] = ['Pages', 'Indexers', 'Settings', 'Actions'];

export function TopSearch({ hits }: { hits: Hit[] }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  // `/` and Ctrl+K / ⌘K focus the search from anywhere outside a text field.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); input.current?.focus(); setOpen(true); }
      else if (e.key === '/' && !typing && !document.querySelector('[role=dialog]')) { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const m = hits.filter((h) => words.every((w) => `${h.group} ${h.label} ${h.detail ?? ''} ${h.words ?? ''}`.toLowerCase().includes(w)));
    return ORDER.flatMap((g) => m.filter((h) => h.group === g));
  }, [q, hits]);
  const cur = Math.min(at, Math.max(0, list.length - 1));

  const go = (h?: Hit) => {
    if (!h) return;
    // Focus stays in the box, so a dialog the result opens hands focus back here on Escape.
    setOpen(false); setQ(''); setAt(0);
    h.run();
  };

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setOpen(true); setAt((cur + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setAt((cur - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(list[cur]); }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); setOpen(false); } else setQ(''); }
  };

  let last = '';
  return (
    <div className="h-search" ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <SearchIcon aria-hidden size={16} />
      <input
        ref={input}
        value={q}
        onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }}
        onClick={() => setOpen(true)}
        onKeyDown={key}
        placeholder="Search pages, indexers, settings…"
        role="combobox"
        aria-label="Search pages, indexers, settings and actions"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && list[cur] ? `${id}-${list[cur].id}` : undefined}
        autoComplete="off"
        spellCheck={false}
      />
      {open && (
        <div className="h-results">
          <ul id={`${id}-list`} role="listbox" aria-label="Search results">
            {list.length === 0 && <li role="presentation" className="none">Nothing called “{q}”. Try a page name, an indexer or “key”.</li>}
            {list.map((h, i) => {
              const head = h.group !== last ? h.group : null;
              last = h.group;
              return (
                <li key={h.id} role="presentation">
                  {head && <div role="presentation" className="grp">{head}</div>}
                  <div id={`${id}-${h.id}`} role="option" aria-selected={i === cur}
                    onMouseDown={(e) => e.preventDefault()} onMouseMove={() => setAt(i)} onClick={() => go(h)}>
                    <span>{h.label}</span>
                    {h.detail && <span className="d">{h.detail}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
