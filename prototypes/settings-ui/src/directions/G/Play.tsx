// PROTOTYPE, throwaway. Direction G: the Play entry, in a neutral, unbranded stream-list mock.
// Not KaijuFlow's UI and not any real player's look: plain greys so only the wording is judged.
import { useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import clsx from 'clsx';
import type { StreamRow } from '../../shared/types';
import { headStart, playEntryVariants, sourceRows, streamTitle } from '../../shared/fixtures';
import { Row, Section, StateLine, Table, Toggle } from './ui';

function rowsFor(v: (typeof playEntryVariants)[number]) {
  const rows: { row: StreamRow; play: boolean }[] = sourceRows.map((row) => ({ row, play: false }));
  rows.splice(v.position === 'first' ? 0 : 1, 0, { row: v.row, play: true });
  return rows;
}

function Mock({ v, phone }: { v: (typeof playEntryVariants)[number]; phone?: boolean }) {
  const rows = rowsFor(v);
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="text-[13px] font-semibold text-[var(--g-text-muted)]">{phone ? 'Phone, 360 wide' : 'Desktop'}</figcaption>
      <div
        className={clsx('overflow-hidden rounded-[8px] border border-[var(--g-mock-line)] bg-[var(--g-mock-bg)] text-[var(--g-mock-text)]', phone ? 'w-full max-w-[360px]' : 'w-full')}
        style={{ fontFamily: 'system-ui, sans-serif' }}
      >
        <div className="border-b border-[var(--g-mock-line)] px-4 py-3">
          <p className={clsx('font-semibold', phone ? 'text-[15px]' : 'text-[17px]')}>{streamTitle}</p>
          <p className="text-[13px] text-[var(--g-mock-muted)]">{rows.length} streams</p>
        </div>
        <ul className={clsx('flex flex-col gap-1.5 overflow-y-auto p-2')}>
          {rows.map(({ row, play }, i) => (
            <li key={i} className={clsx('relative grid gap-3 rounded-[6px] bg-[var(--g-mock-row)] px-3 py-2.5', phone ? 'grid-cols-[76px_minmax(0,1fr)] text-[13px]' : 'grid-cols-[120px_minmax(0,1fr)] text-[14px]')}>
              <span className="whitespace-pre-line font-semibold leading-snug">{row.name}</span>
              <span className="whitespace-pre-line leading-snug text-[var(--g-mock-muted)] [overflow-wrap:anywhere]">{row.description}</span>
              {play && <span className="sr-only">(the Play entry)</span>}
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

export function PlayPage() {
  const [on, setOn] = useState(headStart.on);
  const [saved, setSaved] = useState(false);
  return (
    <main className="flex flex-col gap-10">
      <div className="flex max-w-[72ch] flex-col gap-2">
        <h1 className="g-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Playback</h1>
        <p className="text-[var(--g-text-muted)]">The Play entry sits on top of KaijuFlow’s list in your player. It checks the Sources from the top and plays the first one that works.</p>
      </div>
      <Table label="Playback settings">
        <Row label="Head start" detail={`${headStart.estimate}.`}
          action={<Toggle checked={on} onChange={(v) => { setOn(v); setSaved(true); }} label="Head start" />}>
          <span>Start checking as soon as a title opens, so Play is ready when you press it.</span>
          <span role="status" aria-live="polite" className="text-[13px]">{saved && <StateLine tone="ok">Saved</StateLine>}</span>
        </Row>
      </Table>
      <Section title="The Play entry in a player" aside={<span className="text-[13px] text-[var(--g-text-muted)]">Plain grey on purpose: KaijuFlow only chooses the words</span>}>
      <Tabs.Root defaultValue="1" className="flex flex-col gap-6">
        <Tabs.List aria-label="Play entry wordings" className="flex flex-wrap gap-2">
          {playEntryVariants.map((v) => (
            <Tabs.Tab key={v.key} value={v.key}
              className="flex min-h-11 items-center gap-2 rounded-[var(--g-radius-sm)] border border-[var(--g-border-strong)] bg-[var(--g-surface)] px-3 text-left text-[15px] data-[active]:border-[var(--g-text)] data-[active]:bg-[var(--g-text)] data-[active]:text-[var(--g-bg)]">
              <span className="g-display font-bold tabular-nums">{v.key}</span>
              <span>{v.label}</span>
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {playEntryVariants.map((v) => (
          <Tabs.Panel key={v.key} value={v.key} className="flex flex-col gap-4 focus-visible:outline-offset-4">
            <p className="text-[15px]">
              Name <q className="whitespace-pre-line font-semibold">{v.row.name.replace('\n', ' / ')}</q>, placed {v.position === 'first' ? 'first in the list' : 'second, after the top release'}.
            </p>
            <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
              <Mock v={v} />
              <Mock v={v} phone />
            </div>
          </Tabs.Panel>
        ))}
      </Tabs.Root>
      </Section>
    </main>
  );
}
