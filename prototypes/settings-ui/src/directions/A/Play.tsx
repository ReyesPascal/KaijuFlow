// PROTOTYPE, throwaway. Direction A: Playback page. Head start, then how the ▶ Play entry reads in a player's
// stream list: a neutral, unbranded mock in plain greys, at desktop and phone width, five wordings.
import { useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import type { StreamRow, ViewState } from '../../shared/types';
import { headStart, playEntryVariants, sourceRows, streamTitle } from '../../shared/fixtures';
import { Toggle, ResultLine, type Result } from './ui';

export function PlaybackPage({ state }: { state: ViewState }) {
  const [on, setOn] = useState(headStart.on);
  const [saved, setSaved] = useState<Result>(null);
  const [v, setV] = useState('1');
  const variant = playEntryVariants.find((x) => x.key === v)!;
  const rows: (StreamRow & { play?: boolean })[] = [...sourceRows];
  rows.splice(variant.position === 'first' ? 0 : 1, 0, { ...variant.row, play: true });

  return (
    <div className="a-content">
      <div className="a-head"><div className="a-head-text">
        <h1 className="a-h1">Playback</h1>
        <p className="a-sub">The Play entry sits on top of KaijuFlow’s list in your player. It checks the Sources from the top and plays the first one that works.</p>
      </div></div>

      <section className="a-section" aria-labelledby="a-hs">
        <div className="a-table-wrap">
          <table className="a-table"><tbody><tr>
            <td style={{ width: 168 }}><h2 className="a-h2" id="a-hs">Head start</h2></td>
            <td>
              <span>Start checking as soon as a title opens, so Play is ready when you press it.</span>
              <span className="a-msg">{headStart.estimate}.</span>
            </td>
            <td className="a-cell-action">
              <span style={{ display: 'inline-flex', gap: 12, alignItems: 'center' }}>
                <ResultLine result={saved} />
                <Toggle label="Head start" hideLabel checked={on} onChange={(x) => { setOn(x); setSaved({ level: 'ok', text: x ? 'On. Saved' : 'Off. Saved' }); }} />
              </span>
            </td>
          </tr></tbody></table>
        </div>
      </section>

      <section className="a-section" aria-labelledby="a-pe">
        <div className="a-section-head">
          <h2 className="a-h2" id="a-pe">How the Play entry reads in a player</h2>
          <span className="a-meta">A plain mock, not any real player. Only the words change.</span>
        </div>
        {state === 'loading' ? <p className="a-meta" role="status">Loading…</p> : (
          <Tabs.Root value={v} onValueChange={(x) => setV(String(x))}>
            <Tabs.List className="a-variant-tabs" aria-label="Wording">
              {playEntryVariants.map((x) => (
                <Tabs.Tab key={x.key} value={x.key} className="a-variant-tab" aria-label={`Wording ${x.key}: ${x.label}`}>{x.key}</Tabs.Tab>
              ))}
            </Tabs.List>
            <p className="a-meta" style={{ margin: '8px 0 12px' }}>{variant.key}. {variant.label}, placed {variant.position === 'first' ? 'first' : 'after the top Source'}.</p>
            <Tabs.Panel value={v} className="a-mocks">
              <figure style={{ margin: 0 }}>
                <figcaption className="a-mock-cap">Desktop, 640 wide</figcaption>
                <Mock rows={rows} className="desk" />
              </figure>
              <figure style={{ margin: 0 }}>
                <figcaption className="a-mock-cap">Phone, 360 wide</figcaption>
                <Mock rows={rows.slice(0, 6)} className="phone" />
              </figure>
            </Tabs.Panel>
          </Tabs.Root>
        )}
      </section>
    </div>
  );
}

function Mock({ rows, className }: { rows: (StreamRow & { play?: boolean })[]; className: string }) {
  return (
    <div className={`a-mock ${className}`}>
      <div className="a-mock-title">{streamTitle}</div>
      <ul className="a-mock-list">
        {rows.map((r, i) => (
          <li key={i} className={`a-mock-row ${r.play ? 'play' : ''}`}>
            <span className="a-mock-name">{r.name}</span>
            <span className="a-mock-desc">{r.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
