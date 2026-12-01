// PROTOTYPE, throwaway. Searchable preset list: type to filter, ↓ into the list, ↑ ↓ to move, Enter to pick.
import { useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { presets } from '../../shared/fixtures';
import type { Preset } from '../../shared/types';
import { Keys } from './ui';

export function PresetPicker({ onPick, onManual, idPrefix, search = true }:
  { onPick: (p: Preset) => void; onManual: () => void; idPrefix: string; search?: boolean }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const list = useMemo(() => presets.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())), [q]);
  const listRef = useRef<HTMLUListElement>(null);
  const a = Math.min(at, Math.max(0, list.length - 1));

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a + 1) % Math.max(1, list.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a - 1 + list.length) % Math.max(1, list.length)); }
    else if (e.key === 'Enter' && list[a]) { e.preventDefault(); onPick(list[a]); }
  };

  return (
    <div className="d-presets">
      <label htmlFor={`${idPrefix}-q`} className="d-label">Find your indexer</label>
      <div className="d-searchbox">
        <Search size={16} aria-hidden />
        <input id={`${idPrefix}-q`} className="d-input d-input-bare" value={q} placeholder={`${presets.length} known indexers`}
          {...(search ? { 'data-d-search': true } : {})}
          onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={key}
          role="combobox" aria-expanded="true" aria-controls={`${idPrefix}-list`} aria-autocomplete="list"
          aria-activedescendant={list[a] ? `${idPrefix}-o-${a}` : undefined} />
        <Keys k={['/']} />
      </div>
      <ul ref={listRef} id={`${idPrefix}-list`} role="listbox" aria-label="Known indexers" className="d-preset-list">
        {list.map((p, i) => (
          <li key={p.name} id={`${idPrefix}-o-${i}`} role="option" aria-selected={i === a} className="d-preset"
            onMouseMove={() => setAt(i)} onClick={() => onPick(p)}>
            <span className="d-row-name">{p.name}</span>
            <span className="d-muted d-url">{p.url.replace('https://', '')}</span>
            {i === a && <Keys k={['↵']} />}
          </li>
        ))}
        {list.length === 0 && <li className="d-muted d-preset-none">No known indexer called “{q}”. Enter it manually below.</li>}
      </ul>
      <button type="button" className="d-link" onClick={onManual}>Enter manually: name, address and key</button>
    </div>
  );
}
