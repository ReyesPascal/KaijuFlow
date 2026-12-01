// PROTOTYPE, throwaway. Direction B: the ▶ Play entry inside a neutral, unbranded stream-list mock.
// Not KaijuFlow's UI: plain greys only, so only the wording is judged.
import { useState } from 'react';
import { playEntryVariants, sourceRows, streamTitle } from '../../shared/fixtures';
import type { StreamRow } from '../../shared/types';

function rowsFor(k: string): { row: StreamRow; play: boolean }[] {
  const v = playEntryVariants.find((x) => x.key === k)!;
  const src = sourceRows.map((row) => ({ row, play: false }));
  const at = v.position === 'first' ? 0 : 1;
  return [...src.slice(0, at), { row: v.row, play: true }, ...src.slice(at)];
}

function Mock({ k, phone }: { k: string; phone?: boolean }) {
  const rows = rowsFor(k);
  return (
    <figure
      className="m-0 overflow-hidden"
      style={{
        width: phone ? 360 : '100%', maxWidth: '100%', borderRadius: phone ? 24 : 8,
        background: '#1e1e1e', color: '#e8e8e8', border: '1px solid #4a4a4a',
        fontFamily: 'system-ui, sans-serif', fontSize: phone ? 13 : 14, lineHeight: 1.4,
      }}
      aria-label={`${phone ? 'Phone' : 'Desktop'} stream list, variant ${k}`}
    >
      <div style={{ padding: phone ? '16px 16px 8px' : '20px 24px 12px', borderBottom: '1px solid #3a3a3a' }}>
        <div style={{ fontSize: phone ? 17 : 20, fontWeight: 600 }}>{streamTitle}</div>
        <div style={{ color: '#b8b8b8', fontSize: 13 }}>{rows.length} streams</div>
      </div>
      <ol style={{ listStyle: 'none', margin: 0, padding: phone ? 8 : 12 }}>
        {rows.map(({ row, play }, i) => (
          <li key={i} style={{
            display: 'grid', gridTemplateColumns: phone ? '84px 1fr' : '128px 1fr', gap: phone ? 10 : 16,
            padding: phone ? '10px 8px' : '12px 12px', borderRadius: 6, marginBottom: 4,
            background: play ? '#333333' : '#262626', outline: play ? '1px solid #6a6a6a' : 'none',
          }}>
            <div style={{ whiteSpace: 'pre-line', fontWeight: 600, overflowWrap: 'anywhere' }}>{row.name}</div>
            <div style={{ whiteSpace: 'pre-line', color: '#c8c8c8', overflowWrap: 'anywhere' }}>{row.description}</div>
          </li>
        ))}
      </ol>
    </figure>
  );
}

export function PlayPage() {
  const [k, setK] = useState('1');
  const v = playEntryVariants.find((x) => x.key === k)!;
  const onKey = (e: React.KeyboardEvent) => {
    const i = playEntryVariants.findIndex((x) => x.key === k);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % playEntryVariants.length;
    if (e.key === 'ArrowLeft') n = (i - 1 + playEntryVariants.length) % playEntryVariants.length;
    if (n < 0) return;
    e.preventDefault(); e.stopPropagation();
    setK(playEntryVariants[n].key);
    (e.currentTarget.querySelectorAll('button')[n] as HTMLButtonElement)?.focus();
  };
  return (
    <div className="b-col wide">
      <header className="b-head">
        <h1 className="b-h1">Play entry wording</h1>
        <p className="b-sub">How a player might show the Play entry among the Sources. The list is a plain mock, not any player's look; only the words and their place change.</p>
      </header>
      <div role="tablist" aria-label="Wording variant" className="b-group inline-flex p-1 gap-1 flex-wrap" onKeyDownCapture={onKey}>
        {playEntryVariants.map((x) => (
          <button key={x.key} role="tab" type="button" aria-selected={x.key === k} tabIndex={x.key === k ? 0 : -1}
            onClick={() => setK(x.key)}
            className="b-btn" style={x.key === k ? { background: 'var(--b-accent-soft)', borderColor: 'var(--b-accent)', color: 'var(--b-accent-text)' } : { borderColor: 'transparent' }}>
            {x.key}<span className="sr-only">: {x.label}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 mb-6" role="status"><strong className="font-semibold">Variant {v.key}:</strong> {v.label}. Placed {v.position === 'first' ? 'first in the list' : 'second, after the top Source'}.</p>
      <div role="tabpanel" className="grid gap-8 items-start lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <h2 className="b-gtitle" style={{ marginLeft: 0 }}>Desktop</h2>
          <Mock k={k} />
        </div>
        <div style={{ maxWidth: 360 }}>
          <h2 className="b-gtitle" style={{ marginLeft: 0 }}>Phone, 360 wide</h2>
          <Mock k={k} phone />
        </div>
      </div>
    </div>
  );
}
