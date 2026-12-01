// PROTOTYPE, throwaway. The command palette: type to filter, ↑ ↓ to move, Enter to run, Esc to close (focus goes back).
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Search } from 'lucide-react';
import { Keys } from './ui';

export interface Command { id: string; group: string; label: string; detail?: string; keys?: string[]; run: () => void }

export function Palette({ open, setOpen, commands, container }:
  { open: boolean; setOpen: (o: boolean) => void; commands: Command[]; container: RefObject<HTMLDivElement | null> }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  // Esc returns focus to where it was; a command that moves somewhere handles focus itself.
  const back = useRef<HTMLElement | null>(null);
  const ran = useRef(false);
  useEffect(() => {
    const on = (e: FocusEvent) => { const t = e.target as HTMLElement; if (!t.closest?.('.d-palette')) back.current = t; };
    document.addEventListener('focusin', on);
    return () => document.removeEventListener('focusin', on);
  }, []);
  useEffect(() => { if (open) ran.current = false; }, [open]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return commands.filter((c) => {
      const hay = `${c.group} ${c.label} ${c.detail ?? ''}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [q, commands]);
  const at = Math.min(active, Math.max(0, list.length - 1));

  const run = (c: Command | undefined) => {
    if (!c) return;
    ran.current = true;
    setOpen(false);
    setQ(''); setActive(0);
    c.run();
  };

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((at + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((at - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(list[at]); }
  };

  let lastGroup = '';
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setQ(''); setActive(0); } }}>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="d-scrim" />
        <Dialog.Popup className="d-palette" aria-label="Commands"
          finalFocus={() => (ran.current ? false : back.current && document.contains(back.current) ? back.current : true)}>
          <Dialog.Title className="d-sr">Commands</Dialog.Title>
          <div className="d-palette-search">
            <Search size={16} aria-hidden />
            <input autoFocus className="d-palette-input" placeholder="Type a page, an indexer or an action" value={q}
              onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={key}
              role="combobox" aria-expanded="true" aria-controls="d-palette-list" aria-autocomplete="list"
              aria-activedescendant={list[at] ? `d-pc-${list[at].id}` : undefined} aria-label="Command" />
            <Keys k={['Esc']} />
          </div>
          <ul id="d-palette-list" role="listbox" className="d-palette-list" aria-label="Matching commands">
            {list.length === 0 && <li className="d-palette-empty" role="presentation">Nothing matches “{q}”.</li>}
            {list.map((c, i) => {
              const head = c.group !== lastGroup ? c.group : null;
              lastGroup = c.group;
              return (
                <li key={c.id} role="presentation">
                  {head && <div className="d-palette-group" role="presentation">{head}</div>}
                  <div id={`d-pc-${c.id}`} role="option" aria-selected={i === at} className="d-palette-item"
                    onMouseMove={() => setActive(i)} onClick={() => run(c)}>
                    <span className="d-palette-label">{c.label}</span>
                    <span className="d-palette-detail">{c.detail}</span>
                    {c.keys && <Keys k={c.keys} />}
                    {i === at && <span className="d-palette-enter"><Keys k={['↵']} /></span>}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="d-palette-foot" aria-hidden>
            <span><Keys k={['↑', '↓']} /> Move</span><span><Keys k={['↵']} /> Open</span><span><Keys k={['Esc']} /> Close</span>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
