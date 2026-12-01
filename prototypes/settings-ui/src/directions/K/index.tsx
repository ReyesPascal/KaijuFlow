// PROTOTYPE, throwaway. Variant K "Main and rail, sidebar" (the owner's pick from round 2):
// I's main column + rail and all its options; G's left sidebar (wordmark, pages, failing count, version) with the
// search at the top of the content; H's conciseness (one-line verdict strip, one-line summaries, quiet links, tight rows).
import './tokens.css';
import { useContext, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { indexers, pages, version } from '../../shared/fixtures';
import { TopSearch, type Cmd } from './Search';
import { PortalCtx } from './ui';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

type Page = (typeof pages)[number];
const pageScreen: Partial<Record<Page | 'Setup', Screen>> = { Status: 'status', Indexers: 'indexers', Playback: 'play', Setup: 'connect' };
/** What a search result asks the page it opens to do (open a dialog, show a row…). */
export type Intent = string | null;

/** The wordmark: condensed heavy Bricolage; the i's dot is a play triangle in the accent. */
export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden className="k-display relative inline-flex items-baseline font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: size, fontStretch: '75%' }}>
      Ka
      <span className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 -translate-x-1/2" style={{ width: size * 0.2, height: size * 0.2, top: size * 0.08, marginLeft: size * 0.13 }}>
          <path d="M1 0.6 L9.4 5 L1 9.4 Z" fill="var(--k-accent)" />
        </svg>
      </span>
      ju<span className="ml-[0.04em]">Flow</span>
    </span>
  );
}

type Where = Page | 'Setup';

function NavLink({ p, current, open, note, warn }: { p: Where; current: Where | null; open: (p: Where) => void; note?: string; warn?: boolean }) {
  const here = current === p;
  return (
    <a
      href={`#${p.toLowerCase()}`}
      aria-current={here ? 'page' : undefined}
      onClick={(e) => { e.preventDefault(); open(p); }}
      className={clsx(
        'relative flex min-h-9 items-center justify-between gap-3 rounded-[var(--k-radius-sm)] px-3 text-[14px]',
        here
          ? 'bg-[var(--k-raised)] font-semibold text-[var(--k-text)] before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-[var(--k-accent)]'
          : 'font-medium text-[var(--k-text-muted)] hover:bg-[var(--k-raised)] hover:text-[var(--k-text)]',
      )}
    >
      {p}
      {note && <span className={clsx('text-[13px] font-normal', warn ? 'text-[var(--k-warn)]' : 'text-[var(--k-text-muted)]')}>{note}</span>}
    </a>
  );
}

/** G's sidebar: wordmark on top, the pages, the failing count, the version at the bottom. */
function Sidebar({ current, open, setup, failing }: { current: Where | null; open: (p: Where) => void; setup: boolean; failing: number }) {
  return (
    <div className="hidden w-[232px] shrink-0 border-r border-[var(--k-border)] bg-[var(--k-surface)] lg:block">
      <aside className="sticky top-0 flex h-screen flex-col px-3 pb-4 pt-5" aria-label="KaijuFlow">
        <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }} className="mb-5 flex min-h-11 items-center self-start rounded-[var(--k-radius-sm)] px-3 pt-1 text-[var(--k-text)]">
          <Wordmark size={30} />
          <span className="sr-only">KaijuFlow, Status</span>
        </a>
        <nav aria-label="Pages" className="flex flex-col gap-0.5">
          {setup && (
            <>
              <NavLink p="Setup" current={current} open={open} note="2 of 3" />
              <div role="separator" className="mx-3 my-2 h-px bg-[var(--k-border)]" />
            </>
          )}
          {pages.map((p) => (
            <NavLink key={p} p={p} current={current} open={open} warn
              note={p === 'Indexers' && failing ? `${failing} failing` : undefined} />
          ))}
        </nav>
        <div className="mt-auto border-t border-[var(--k-border)] px-3 pt-4 text-[13px] text-[var(--k-text-muted)]">
          <p>Version <span className="tabular-nums">{version.current}</span></p>
          <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }} className="font-medium text-[var(--k-accent-text)] underline decoration-1 underline-offset-[3px]">
            {version.available} is available
          </a>
        </div>
      </aside>
    </div>
  );
}

/** Below 1024px the sidebar folds into one bar: the wordmark and a page menu. */
function PhoneBar({ current, open, setup }: { current: Where | null; open: (p: Where) => void; setup: boolean }) {
  const container = useContext(PortalCtx);
  const list: Where[] = setup ? ['Setup', ...pages] : [...pages];
  return (
    <header className="flex items-center justify-between gap-4 border-b border-[var(--k-border)] bg-[var(--k-surface)] px-4 py-2 lg:hidden">
      <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }} className="flex min-h-11 items-center rounded-[var(--k-radius-sm)] pt-1 text-[var(--k-text)]">
        <Wordmark size={28} />
        <span className="sr-only">KaijuFlow, Status</span>
      </a>
      <Menu.Root>
        <Menu.Trigger className="flex min-h-11 items-center gap-1.5 rounded-[var(--k-radius-sm)] border border-[var(--k-border-strong)] px-3 text-[14px] font-semibold">
          {current ?? 'Pages'}
          <ChevronDown aria-hidden size={16} />
        </Menu.Trigger>
        <Menu.Portal container={container}>
          <Menu.Positioner sideOffset={6} align="end" className="z-50">
            <Menu.Popup aria-label="Pages" className="k-pop min-w-[220px] rounded-[var(--k-radius)] border border-[var(--k-border)] bg-[var(--k-surface)] p-1.5 text-[var(--k-text)] shadow-[0_12px_32px_rgb(0_0_0/.2)]">
              {list.map((p) => (
                <Menu.Item key={p} onClick={() => open(p)}
                  className={clsx('flex min-h-11 cursor-pointer items-center justify-between rounded-[var(--k-radius-sm)] px-3 text-[14px] outline-none data-[highlighted]:bg-[var(--k-raised)]', current === p && 'font-semibold')}>
                  {p}
                  {current === p && <span className="text-[13px] text-[var(--k-text-muted)]">This page</span>}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </header>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <main>
      <h1 tabIndex={-1} className="k-display text-[22px] font-bold leading-tight outline-none">{page}</h1>
      <p className="mt-2 text-[var(--k-text-muted)]">Not part of this prototype. Status, Indexers, setup and the Play entry are.</p>
    </main>
  );
}

function Direction({ screen, state, go }: DirectionProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const [intent, setIntent] = useState<Intent>(null);
  const open = (p: Where) => {
    const s = pageScreen[p];
    if (s) { setStub(null); go(s); } else setStub(p as Page);
  };
  const to = (s: Screen, i: Intent = null) => { setStub(null); setIntent(i); go(s); };
  const current: Where = stub ?? (screen === 'status' ? 'Status' : screen === 'indexers' ? 'Indexers' : screen === 'play' ? 'Playback' : 'Setup');
  const setup = screen === 'connect' || state === 'empty';
  const failing = state === 'normal' ? indexers.filter((i) => i.health === 'failing').length : 0;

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
      <div ref={setRoot} className="flex min-h-screen">
        <Sidebar current={current} open={open} setup={setup} failing={failing} />
        <div className="flex min-w-0 flex-1 flex-col">
          <PhoneBar current={current} open={open} setup={setup} />
          <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-6 px-4 pb-28 pt-5 sm:px-8 sm:pt-6">
            <div role="search"><TopSearch cmds={cmds} className="w-full sm:max-w-[420px]" /></div>
        {stub ? <Stub page={stub} />
          : screen === 'status' ? <StatusPage key={state} state={state} go={go} intent={intent} done={done} />
          : screen === 'indexers' ? <IndexersPage key={state} state={state} intent={intent} done={done} />
          : screen === 'connect' ? <ConnectPage key={state} state={state} go={go} intent={intent} done={done} />
          : <PlayPage />}
          </div>
        </div>
      </div>
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'K · Main and rail, sidebar', font: 'Bricolage Grotesque + Public Sans', Direction };
export default mod;
