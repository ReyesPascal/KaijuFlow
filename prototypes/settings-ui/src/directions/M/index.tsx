// PROTOTYPE, throwaway. Direction M, shown as variant F "Top bar, tables":
// E's brand (wordmark, top bar, verdict band, Bricolage + Public Sans, sage + orange) with A's neatness
// (one content width, one left edge, aligned tables: label / state / action) and D's search in the top bar.
import './tokens.css';
import { useContext, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { indexers, pages } from '../../shared/fixtures';
import { PortalCtx, wrap } from './ui';
import { TopSearch, type Hit } from './Search';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

export type Page = (typeof pages)[number];
/** Where a search result wants to land once its page is showing. `n` makes a repeat of the same target fire again. */
export interface Intent { target: string; n: number }
const pageScreen: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers' };

/** The wordmark: condensed heavy Bricolage; the i's dot is a play triangle in the accent. */
export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden className="m-display relative inline-flex items-baseline font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: size, fontStretch: '75%' }}>
      Ka
      <span className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 -translate-x-1/2" style={{ width: size * 0.2, height: size * 0.2, top: size * 0.08, marginLeft: size * 0.13 }}>
          <path d="M1 0.6 L9.4 5 L1 9.4 Z" fill="var(--m-accent)" />
        </svg>
      </span>
      ju<span className="ml-[0.04em]">Flow</span>
    </span>
  );
}

function PagesMenu({ current, open }: { current: Page | null; open: (p: Page) => void }) {
  const container = useContext(PortalCtx);
  return (
    <Menu.Root>
      <Menu.Trigger className="flex min-h-10 items-center gap-1.5 rounded-[var(--m-radius-sm)] border border-[var(--m-border-strong)] px-3 text-[15px] font-semibold">
        {current ?? 'Setup'}
        <ChevronDown aria-hidden size={16} />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner sideOffset={6} align="end" className="z-50">
          <Menu.Popup aria-label="Pages" className="m-pop min-w-[220px] rounded-[var(--m-radius)] border border-[var(--m-border)] bg-[var(--m-surface)] p-1.5 text-[var(--m-text)] shadow-[0_12px_32px_rgb(0_0_0/.2)]">
            {pages.map((p) => (
              <Menu.Item key={p} onClick={() => open(p)}
                className={clsx('flex min-h-11 cursor-pointer items-center justify-between rounded-[var(--m-radius-sm)] px-3 text-[15px] outline-none data-[highlighted]:bg-[var(--m-raised)]', current === p && 'font-semibold')}>
                {p}
                {current === p && <span className="text-[13px] text-[var(--m-text-muted)]">This page</span>}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function TopBar({ current, open, hits }: { current: Page | null; open: (p: Page) => void; hits: Hit[] }) {
  return (
    <header className="border-b border-[var(--m-border)] bg-[var(--m-surface)]">
      <div className={clsx(wrap, 'flex flex-wrap items-center gap-x-6 gap-y-2 py-2')}>
        <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }} className="flex min-h-12 items-center rounded-[var(--m-radius-sm)] pr-1 pt-1 text-[var(--m-text)]">
          <Wordmark />
          <span className="sr-only">KaijuFlow, Status</span>
        </a>
        <nav aria-label="Pages" className="hidden xl:block">
          <div className="flex items-center gap-0.5">
            {pages.map((p) => (
              <a key={p} href={`#${p.toLowerCase()}`} aria-current={current === p ? 'page' : undefined}
                onClick={(e) => { e.preventDefault(); open(p); }}
                className={clsx('relative flex min-h-11 items-center rounded-[var(--m-radius-sm)] px-2.5 text-[15px]',
                  current === p
                    ? 'font-semibold text-[var(--m-text)] after:absolute after:inset-x-2.5 after:-bottom-[9px] after:h-[3px] after:rounded-full after:bg-[var(--m-accent)]'
                    : 'text-[var(--m-text-muted)] hover:bg-[var(--m-raised)] hover:text-[var(--m-text)]')}>
                {p}
              </a>
            ))}
          </div>
        </nav>
        <div className="ml-auto xl:hidden"><PagesMenu current={current} open={open} /></div>
        <TopSearch hits={hits} className="order-last w-full xl:order-none xl:ml-auto xl:w-[300px]" />
      </div>
    </header>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <main className={clsx(wrap, 'py-10')}>
      <h1 className="m-display text-[34px] font-bold leading-tight">{page}</h1>
      <p className="mt-2 text-[var(--m-text-muted)]">Not part of this prototype. Status, Indexers, setup and the Play entry are.</p>
    </main>
  );
}

function Direction({ screen, state, go }: DirectionProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const [intent, setIntent] = useState<Intent | null>(null);
  const open = (p: Page) => {
    const s = pageScreen[p];
    if (s) { setStub(null); go(s); } else setStub(p);
  };
  const to = (s: Screen, target?: string) => {
    setStub(null); go(s);
    if (target) setIntent((i) => ({ target, n: (i?.n ?? 0) + 1 }));
  };
  const current: Page | null = stub ?? (screen === 'status' ? 'Status' : screen === 'indexers' ? 'Indexers' : null);

  const hits = useMemo<Hit[]>(() => [
    ...pages.map((p): Hit => ({ id: `p-${p}`, group: 'Pages', label: p, run: () => open(p) })),
    { id: 'p-setup', group: 'Pages', label: 'Setup', detail: 'Step 2 of 3: Connect', run: () => to('connect', 'top') },
    { id: 'p-play', group: 'Pages', label: 'Play entry wording', detail: 'How KaijuFlow ▶ Play reads in a player', run: () => to('play') },
    ...indexers.map((ix): Hit => ({ id: `i-${ix.id}`, group: 'Indexers', label: ix.name, detail: ix.enabled ? ix.message : 'Switched off', run: () => to('indexers', `ix-${ix.id}`) })),
    { id: 's-provider', group: 'Settings', label: 'Usenet provider', detail: 'Server, port, TLS, login, connections', run: () => to('connect', 'provider') },
    { id: 's-tmdb', group: 'Settings', label: 'TMDB key', detail: 'Title lookups, needed', run: () => to('indexers', 'tmdb') },
    { id: 's-tvdb', group: 'Settings', label: 'TVDB key and PIN', detail: 'Title lookups, optional', run: () => to('indexers', 'tvdb') },
    { id: 's-proxy', group: 'Settings', label: 'Indexer proxy', detail: 'Indexers, Advanced', run: () => to('indexers', 'proxy') },
    { id: 's-version', group: 'Settings', label: 'Version and updates', detail: '0.9.2 available', run: () => to('status', 'install') },
    { id: 'a-add', group: 'Actions', label: 'Add indexer', run: () => to('indexers', 'add') },
    { id: 'a-fix', group: 'Actions', label: 'Update NZBGeek API key', detail: 'Login failed: the indexer rejected the API key', run: () => to('indexers', 'edit-ng') },
    { id: 'a-cache', group: 'Actions', label: 'Clear cache', detail: 'Forgets saved searches and Source checks', run: () => to('status', 'clear-cache') },
    { id: 'a-setup', group: 'Actions', label: 'Finish setup', run: () => to('connect', 'top') },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], []);

  return (
    <PortalCtx.Provider value={root}>
      <div ref={setRoot} className="min-h-screen pb-24">
        <TopBar current={current} open={open} hits={hits} />
        {stub ? <Stub page={stub} />
          : screen === 'status' ? <StatusPage key={state} state={state} go={go} intent={intent} />
          : screen === 'indexers' ? <IndexersPage key={state} state={state} intent={intent} />
          : screen === 'connect' ? <ConnectPage key={state} state={state} go={go} intent={intent} />
          : <PlayPage />}
      </div>
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'F · Top bar, tables', font: 'Bricolage Grotesque + Public Sans', Direction };
export default mod;
