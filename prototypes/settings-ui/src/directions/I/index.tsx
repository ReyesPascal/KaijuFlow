// PROTOTYPE, throwaway. Variant I "Main and rail" (round 2, from E + A's neatness + D's search):
// E's top bar and wordmark with a search box, E's verdict band, then one fixed grid on every page:
// a main column and a 340px rail whose rows line up with the main column's rows.
import './tokens.css';
import { useContext, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { indexers, pages } from '../../shared/fixtures';
import { TopSearch, type Cmd } from './Search';
import { PortalCtx } from './ui';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

type Page = (typeof pages)[number];
const pageScreen: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers' };
/** What a search result asks the page it opens to do (open a dialog, show a row…). */
export type Intent = string | null;

/** The wordmark: condensed heavy Bricolage; the i's dot is a play triangle in the accent. */
export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden className="i-display relative inline-flex items-baseline font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: size, fontStretch: '75%' }}>
      Ka
      <span className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 -translate-x-1/2" style={{ width: size * 0.2, height: size * 0.2, top: size * 0.08, marginLeft: size * 0.13 }}>
          <path d="M1 0.6 L9.4 5 L1 9.4 Z" fill="var(--i-accent)" />
        </svg>
      </span>
      ju<span className="ml-[0.04em]">Flow</span>
    </span>
  );
}

function TopBar({ current, open, setup, cmds }: { current: Page | null; open: (p: Page) => void; setup: boolean; cmds: Cmd[] }) {
  const item = (p: Page) => (
    <a
      key={p}
      href={`#${p.toLowerCase()}`}
      aria-current={current === p ? 'page' : undefined}
      onClick={(e) => { e.preventDefault(); open(p); }}
      className={clsx(
        'relative flex min-h-11 items-center rounded-[var(--i-radius-sm)] px-3 text-[15px] font-medium',
        current === p
          ? 'text-[var(--i-text)] after:absolute after:inset-x-3 after:-bottom-[9px] after:h-[3px] after:rounded-full after:bg-[var(--i-accent)]'
          : 'text-[var(--i-text-muted)] hover:bg-[var(--i-raised)] hover:text-[var(--i-text)]',
      )}
    >
      {p}
    </a>
  );
  return (
    <header className="border-b border-[var(--i-border)] bg-[var(--i-surface)]">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-5">
        <a
          href="#status"
          onClick={(e) => { e.preventDefault(); open('Status'); }}
          className="flex min-h-12 items-center rounded-[var(--i-radius-sm)] pr-1 pt-1 text-[var(--i-text)]"
        >
          <Wordmark />
          <span className="sr-only">KaijuFlow, Status</span>
        </a>
        <nav aria-label="Pages" className="hidden lg:block">
          <div className="flex items-center gap-0.5">{pages.map(item)}</div>
        </nav>
        <div className="order-2 ml-auto flex items-center gap-3 sm:ml-0 lg:hidden">
          {setup && <p className="text-[13px] text-[var(--i-text-muted)]">Setup, step 2 of 3</p>}
          <Menu.Root>
            <Menu.Trigger className="flex min-h-11 items-center gap-1.5 rounded-[var(--i-radius-sm)] border border-[var(--i-border-strong)] px-3 text-[15px] font-semibold">
              {current ?? 'Pages'}
              <ChevronDown aria-hidden size={16} />
            </Menu.Trigger>
            <PortalMenu current={current} open={open} />
          </Menu.Root>
        </div>
        <TopSearch cmds={cmds} className="order-last w-full sm:order-1 sm:ml-auto sm:w-[300px]" />
      </div>
    </header>
  );
}

function PortalMenu({ current, open }: { current: Page | null; open: (p: Page) => void }) {
  const container = useContext(PortalCtx);
  return (
    <Menu.Portal container={container}>
      <Menu.Positioner sideOffset={6} align="end" className="z-50">
        <Menu.Popup aria-label="Pages" className="i-pop min-w-[220px] rounded-[var(--i-radius)] border border-[var(--i-border)] bg-[var(--i-surface)] p-1.5 text-[var(--i-text)] shadow-[0_12px_32px_rgb(0_0_0/.2)]">
          {pages.map((p) => (
            <Menu.Item
              key={p}
              onClick={() => open(p)}
              className={clsx(
                'flex min-h-11 cursor-pointer items-center justify-between rounded-[var(--i-radius-sm)] px-3 text-[15px] outline-none data-[highlighted]:bg-[var(--i-raised)]',
                current === p && 'font-semibold',
              )}
            >
              {p}
              {current === p && <span className="text-[13px] text-[var(--i-text-muted)]">This page</span>}
            </Menu.Item>
          ))}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <main className="mx-auto max-w-[1180px] px-4 py-10 sm:px-5">
      <h1 tabIndex={-1} className="i-display text-[34px] font-bold leading-tight outline-none">{page}</h1>
      <p className="mt-2 text-[var(--i-text-muted)]">Not part of this prototype. Status, Indexers, setup and the Play entry are.</p>
    </main>
  );
}

function Direction({ screen, state, go }: DirectionProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const [intent, setIntent] = useState<Intent>(null);
  const open = (p: Page) => {
    const s = pageScreen[p];
    if (s) { setStub(null); go(s); } else setStub(p);
  };
  const to = (s: Screen, i: Intent = null) => { setStub(null); setIntent(i); go(s); };
  const current: Page | null = stub ?? (screen === 'status' ? 'Status' : screen === 'indexers' ? 'Indexers' : screen === 'play' ? 'Playback' : null);

  const cmds = useMemo<Cmd[]>(() => [
    ...pages.map((p) => ({ id: `p-${p}`, group: 'Pages' as const, label: p, run: () => open(p) })),
    { id: 'p-setup', group: 'Pages', label: 'Setup: Connect', detail: 'Step 2 of 3', run: () => to('connect') },
    { id: 'p-play', group: 'Pages', label: 'Play entry in a player', detail: 'Playback', run: () => to('play') },
    ...indexers.map((ix) => ({ id: `ix-${ix.id}`, group: 'Indexers' as const, label: ix.name,
      detail: ix.health === 'failing' ? 'Failing' : ix.enabled ? 'On' : 'Off', run: () => to('indexers', `row:${ix.id}`) })),
    { id: 's-provider', group: 'Settings', label: 'Usenet provider', detail: 'Server, login, connections', run: () => to('connect', 'provider') },
    { id: 's-tmdb', group: 'Settings', label: 'TMDB key', detail: 'Title lookups', run: () => to('indexers', 'tmdb') },
    { id: 's-tvdb', group: 'Settings', label: 'TVDB key and PIN', detail: 'Title lookups, optional', run: () => to('indexers', 'tvdb') },
    { id: 's-proxy', group: 'Settings', label: 'Indexer proxy', detail: 'Indexers, Advanced', run: () => to('indexers', 'proxy') },
    { id: 's-head', group: 'Settings', label: 'Head start', detail: 'Playback', run: () => open('Playback') },
    { id: 's-results', group: 'Settings', label: 'Resolutions and order', detail: 'Results', run: () => open('Results') },
    { id: 's-manifest', group: 'Settings', label: 'Manifest link', detail: 'Install', run: () => open('Install') },
    { id: 'a-add', group: 'Actions', label: 'Add indexer', run: () => to('indexers', 'add') },
    { id: 'a-fix', group: 'Actions', label: 'Fix NZBGeek', detail: 'Update its API key', run: () => to('indexers', 'edit:ng') },
    { id: 'a-cache', group: 'Actions', label: 'Clear cache', detail: 'Status', run: () => to('status', 'clear-cache') },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [screen]);

  const done = () => setIntent(null);
  return (
    <PortalCtx.Provider value={root}>
      <div ref={setRoot} className="min-h-screen pb-24">
        <TopBar current={current} open={open} setup={screen === 'connect' && !stub} cmds={cmds} />
        {stub ? <Stub page={stub} />
          : screen === 'status' ? <StatusPage key={state} state={state} go={go} intent={intent} done={done} />
          : screen === 'indexers' ? <IndexersPage key={state} state={state} intent={intent} done={done} />
          : screen === 'connect' ? <ConnectPage key={state} state={state} go={go} intent={intent} done={done} />
          : <PlayPage />}
      </div>
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'I · Main and rail', font: 'Bricolage Grotesque + Public Sans', Direction };
export default mod;
