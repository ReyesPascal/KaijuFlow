// PROTOTYPE, throwaway. Variant K (from I): the Play entry (desktop mock in the main column, phone mock in the rail), in a neutral, unbranded stream-list mock.
// Not KaijuFlow's UI and not any real player's look: plain greys so only the wording is judged.
import { Tabs } from '@base-ui/react/tabs';
import clsx from 'clsx';
import type { StreamRow } from '../../shared/types';
import { PageHead, grid2, wrap } from './ui';
import { playEntryVariants, sourceRows, streamTitle } from '../../shared/fixtures';

function rowsFor(v: (typeof playEntryVariants)[number]) {
  const rows: { row: StreamRow; play: boolean }[] = sourceRows.map((row) => ({ row, play: false }));
  rows.splice(v.position === 'first' ? 0 : 1, 0, { row: v.row, play: true });
  return rows;
}

function Mock({ v, phone }: { v: (typeof playEntryVariants)[number]; phone?: boolean }) {
  const rows = rowsFor(v);
  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="k-display flex min-h-7 items-end text-[17px] font-bold leading-6">{phone ? 'Phone' : 'Desktop'}</figcaption>
      <div
        className={clsx('overflow-hidden rounded-[8px] border border-[var(--k-mock-line)] bg-[var(--k-mock-bg)] text-[var(--k-mock-text)]', 'w-full')}
        style={{ fontFamily: 'system-ui, sans-serif' }}
      >
        <div className="border-b border-[var(--k-mock-line)] px-4 py-3">
          <p className={clsx('font-semibold', phone ? 'text-[14px]' : 'text-[17px]')}>{streamTitle}</p>
          <p className="text-[13px] text-[var(--k-mock-muted)]">{rows.length} streams</p>
        </div>
        <ul className={clsx('flex flex-col gap-1.5 overflow-y-auto p-2')}>
          {rows.map(({ row, play }, i) => (
            <li key={i} className={clsx('relative grid gap-3 rounded-[6px] bg-[var(--k-mock-row)] px-3 py-2.5', phone ? 'grid-cols-[76px_minmax(0,1fr)] text-[13px]' : 'grid-cols-[120px_minmax(0,1fr)] text-[14px]')}>
              <span className="whitespace-pre-line font-semibold leading-snug">{row.name}</span>
              <span className="whitespace-pre-line leading-snug text-[var(--k-mock-muted)] [overflow-wrap:anywhere]">{row.description}</span>
              {play && <span className="sr-only">(the Play entry)</span>}
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

export function PlayPage() {
  return (
    <main className={clsx(wrap, 'flex flex-col gap-5')}>
      <PageHead title="The Play entry in a player" sub="KaijuFlow chooses the words; the player draws the list. Plain grey on purpose." />
      <Tabs.Root defaultValue="1" className="flex flex-col gap-6">
        <Tabs.List aria-label="Play entry wordings" className="flex flex-wrap gap-2">
          {playEntryVariants.map((v) => (
            <Tabs.Tab key={v.key} value={v.key}
              className="flex min-h-9 items-center gap-2 rounded-[var(--k-radius-sm)] border border-[var(--k-border-strong)] bg-[var(--k-surface)] px-3 text-left text-[14px] data-[active]:border-[var(--k-text)] data-[active]:bg-[var(--k-text)] data-[active]:text-[var(--k-bg)]">
              <span className="k-display font-bold tabular-nums">{v.key}</span>
              <span>{v.label}</span>
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {playEntryVariants.map((v) => (
          <Tabs.Panel key={v.key} value={v.key} className="flex flex-col gap-4 focus-visible:outline-offset-4">
            <p className="text-[14px]">
              Name <q className="whitespace-pre-line font-semibold">{v.row.name.replace('\n', ' / ')}</q>, placed {v.position === 'first' ? 'first in the list' : 'second, after the top release'}.
            </p>
            <div className={clsx(grid2, 'items-start')}>
              <Mock v={v} />
              <Mock v={v} phone />
            </div>
          </Tabs.Panel>
        ))}
      </Tabs.Root>
    </main>
  );
}
