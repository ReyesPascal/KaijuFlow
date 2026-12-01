// PROTOTYPE, throwaway. Direction C: the Play entry as a player would list it. Neutral greys, no player's look.
import { useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { playEntryVariants, sourceRows, streamTitle } from '../../shared/fixtures';
import type { StreamRow } from '../../shared/types';

export function Play() {
  const [k, setK] = useState(playEntryVariants[0].key);
  return (
    <>
      <h1 className="c-lead">How a player shows the Play entry</h1>
      <p className="c-lead-after">
        This is not a KaijuFlow screen. It stands in for a player’s stream list, kept plain so only the wording is judged.
      </p>
      <Tabs.Root value={k} onValueChange={(v) => setK(String(v))}>
        <Tabs.List className="c-variants" aria-label="Wording to try">
          {playEntryVariants.map((v) => (
            <Tabs.Tab key={v.key} value={v.key} className="c-variant-tab" aria-label={`${v.key}: ${v.label}`}>{v.key}</Tabs.Tab>
          ))}
        </Tabs.List>
        {playEntryVariants.map((v) => {
          const rows: (StreamRow & { entry?: boolean })[] = [...sourceRows];
          rows.splice(v.position === 'first' ? 0 : 1, 0, { ...v.row, entry: true });
          return (
            <Tabs.Panel key={v.key} value={v.key}>
              <p className="c-p"><strong>{v.key}. {v.label}.</strong> <span className="c-muted">Placed {v.position === 'first' ? 'first' : 'second, after the top release'}.</span></p>
              <div className="c-mocks">
                <div>
                  <p className="c-mock-caption">Desktop width</p>
                  <Mock rows={rows} />
                </div>
                <div>
                  <p className="c-mock-caption">Phone width</p>
                  <Mock rows={rows} phone />
                </div>
              </div>
            </Tabs.Panel>
          );
        })}
      </Tabs.Root>
    </>
  );
}

function Mock({ rows, phone }: { rows: (StreamRow & { entry?: boolean })[]; phone?: boolean }) {
  return (
    <div className={`c-mock${phone ? ' c-mock-phone' : ''}`} role="group" aria-label={`Stream list mock-up at ${phone ? 'phone' : 'desktop'} width`}>
      <p className="c-mock-title">{streamTitle}</p>
      <p className="c-mock-sub">Streams</p>
      <ul className="c-mock-list">
        {rows.map((r, i) => (
          <li className="c-mock-row" key={i} data-entry={r.entry || undefined}>
            <span className="c-mock-name">{r.name}</span>
            <span className="c-mock-desc">{r.description}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
