// PROTOTYPE, throwaway. The Play entry as a player could show it: a neutral, unbranded stream list,
// at desktop and phone width. Only the words vary; keys 1–5 switch the variant.
import { useEffect, useState } from 'react';
import { playEntryVariants, sourceRows, streamTitle } from '../../shared/fixtures';
import type { StreamRow } from '../../shared/types';
import type { Ctx } from './index';
import { Keys } from './ui';

export function PlayPage(_c: Ctx) {
  const [k, setK] = useState('1');
  const v = playEntryVariants.find((x) => x.key === k)!;

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (playEntryVariants.some((x) => x.key === e.key)) setK(e.key);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const rows: (StreamRow & { entry?: boolean })[] = [...sourceRows];
  rows.splice(v.position === 'first' ? 0 : 1, 0, { ...v.row, entry: true });

  return (
    <div className="d-play-page">
      <div className="d-detail-head">
        <h1 className="d-h1">Play entry wording</h1>
      </div>
      <p className="d-text">How a player could list the Play entry among the Sources. The list below is a plain stand-in, not KaijuFlow’s look or any player’s; only the words are being judged.</p>

      <div role="tablist" aria-label="Wording variant" className="d-tabs">
        {playEntryVariants.map((x) => (
          <button key={x.key} role="tab" type="button" aria-selected={x.key === k} className="d-tab" onClick={() => setK(x.key)}
            id={`d-tab-${x.key}`} aria-controls="d-play-panel">
            <Keys k={[x.key]} /> <span>{x.label}</span>
          </button>
        ))}
      </div>
      <p className="d-muted d-play-where">Placed {v.position === 'first' ? 'first, above every Source' : 'second, after the top Source'}. Press 1 to 5 to switch.</p>

      <div id="d-play-panel" role="tabpanel" aria-labelledby={`d-tab-${k}`} className="d-mocks">
        <figure className="d-mock-wrap">
          <figcaption className="d-muted">Desktop</figcaption>
          <Mock rows={rows} width="wide" />
        </figure>
        <figure className="d-mock-wrap">
          <figcaption className="d-muted">Phone</figcaption>
          <Mock rows={rows} width="phone" />
        </figure>
      </div>
    </div>
  );
}

function Mock({ rows, width }: { rows: (StreamRow & { entry?: boolean })[]; width: 'wide' | 'phone' }) {
  return (
    <div className={`dn-mock dn-${width}`} aria-label={`Stream list for ${streamTitle}, ${width === 'wide' ? 'desktop' : 'phone'} width`} role="group">
      <div className="dn-head">
        <div><p className="dn-title">{streamTitle}</p><p className="dn-sub">Streams</p></div>
      </div>
      <ul className="dn-list">
        {rows.map((r, i) => (
          <li key={i} className="dn-row">
            <span className="dn-name">{r.name}</span>
            <span className="dn-desc">{r.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
