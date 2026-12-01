// PROTOTYPE, throwaway. Direction G "Sidebar": E's brand, options and look; A's left sidebar and aligned tables;
// one search box at the top of the content. E's wordmark heads the sidebar; E's verdict band sits inside the content.
import './tokens.css';
import { useContext, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { indexers, pages, version } from '../../shared/fixtures';
import { PortalCtx } from './ui';
import { SearchBox, type Hit } from './Search';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

type Page = (typeof pages)[number];
type Where = Page | 'Setup';
/** Something a search result asks the page it lands on to do (open a dialog, clear the cache…). */
export type Intent =
  | { kind: 'edit'; id: string } | { kind: 'add' } | { kind: 'lookup'; which: 'tmdb' | 'tvdb' } | { kind: 'proxy' } | { kind: 'clearCache' };

const pageScreen: Partial<Record<Where, Screen>> = { Status: 'status', Indexers: 'indexers', Playback: 'play', Setup: 'connect' };
const screenPage: Record<Screen, Where> = { status: 'Status', indexers: 'Indexers', play: 'Playback', connect: 'Setup' };

/** The wordmark: condensed heavy Bricolage; the i's dot is a play triangle in the accent. */
export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span aria-hidden className="g-display relative inline-flex items-baseline font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: size, fontStretch: '75%' }}>
      Ka
      <span className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 -translate-x-1/2" style={{ width: size * 0.2, height: size * 0.2, top: size * 0.08, marginLeft: size * 0.13 }}>
          <path d="M1 0.6 L9.4 5 L1 9.4 Z" fill="var(--g-accent)" />
        </svg>
      </span>
      ju<span className="ml-[0.04em]">Flow</span>
    </span>
  );
}

function NavLink({ p, current, open, note }: { p: Where; current: Where; open: (p: Where) => void; note?: string }) {
  const here = current === p;
  return (
    <a
      href={`#${p.toLowerCase()}`}
      aria-current={here ? 'page' : undefined}
      onClick={(e) => { e.preventDefault(); open(p); }}
      className={clsx(
        'relative flex min-h-10 items-center justify-between gap-3 rounded-[var(--g-radius-sm)] px-3 text-[15px]',
        here
          ? 'bg-[var(--g-raised)] font-semibold text-[var(--g-text)] before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-[var(--g-accent)]'
          : 'font-medium text-[var(--g-text-muted)] hover:bg-[var(--g-raised)] hover:text-[var(--g-text)]',
      )}
    >
      {p}
      {note && <span className={clsx('text-[13px] font-normal', p === 'Indexers' ? 'text-[var(--g-warn)]' : 'text-[var(--g-text-muted)]')}>{note}</span>}
    </a>
  );
}

function Sidebar({ current, open, setup, failing }: { current: Where; open: (p: Where) => void; setup: boolean; failing: number }) {
  return (
    <div className="hidden w-[240px] shrink-0 border-r border-[var(--g-border)] bg-[var(--g-surface)] lg:block">
    <aside className="sticky top-0 flex h-screen flex-col px-3 pb-4 pt-5" aria-label="KaijuFlow">
      <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }} className="mb-6 flex min-h-11 items-center self-start rounded-[var(--g-radius-sm)] px-3 pt-1 text-[var(--g-text)]">
        <Wordmark />
        <span className="sr-only">KaijuFlow, Status</span>
      </a>
      <nav aria-label="Pages" className="flex flex-col gap-0.5">
        {setup && (
          <>
            <NavLink p="Setup" current={current} open={open} note="2 of 3" />
            <div role="separator" className="mx-3 my-2 h-px bg-[var(--g-border)]" />
          </>
        )}
        {pages.map((p) => <NavLink key={p} p={p} current={current} open={open} note={p === 'Indexers' && failing ? `${failing} failing` : undefined} />)}
      </nav>
      <div className="mt-auto border-t border-[var(--g-border)] px-3 pt-4 text-[13px] text-[var(--g-text-muted)]">
        <p>Version <span className="tabular-nums">{version.current}</span></p>
        <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }} className="font-medium text-[var(--g-accent-text)] underline decoration-1 underline-offset-[3px]">
          {version.available} is available
        </a>
      </div>
    </aside>
    </div>
  );
}

/** Below 1024px the sidebar folds into one bar: the wordmark and a page menu. */
function PhoneBar({ current, open, setup }: { current: Where; open: (p: Where) => void; setup: boolean }) {
  const container = useContext(PortalCtx);
  const list: Where[] = setup ? ['Setup', ...pages] : [...pages];
  return (
    <header className="flex items-center justify-between gap-4 border-b border-[var(--g-border)] bg-[var(--g-surface)] px-4 py-2 lg:hidden">
      <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }} className="flex min-h-11 items-center rounded-[var(--g-radius-sm)] pt-1 text-[var(--g-text)]">
        <Wordmark size={28} />
        <span className="sr-only">KaijuFlow, Status</span>
      </a>
      <Menu.Root>
        <Menu.Trigger className="flex min-h-11 items-center gap-1.5 rounded-[var(--g-radius-sm)] border border-[var(--g-border-strong)] px-3 text-[15px] font-semibold">
          {current}
          <ChevronDown aria-hidden size={16} />
        </Menu.Trigger>
        <Menu.Portal container={container}>
          <Menu.Positioner sideOffset={6} align="end" className="z-50">
            <Menu.Popup aria-label="Pages" className="g-pop min-w-[220px] rounded-[var(--g-radius)] border border-[var(--g-border)] bg-[var(--g-surface)] p-1.5 text-[var(--g-text)] shadow-[0_12px_32px_rgb(0_0_0/.2)]">
              {list.map((p) => (
                <Menu.Item key={p} onClick={() => open(p)}
                  className={clsx('flex min-h-11 cursor-pointer items-center justify-between rounded-[var(--g-radius-sm)] px-3 text-[15px] outline-none data-[highlighted]:bg-[var(--g-raised)]', current === p && 'font-semibold')}>
                  {p}
                  {current === p && <span className="text-[13px] text-[var(--g-text-muted)]">This page</span>}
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
    <main className="flex flex-col gap-2">
      <h1 className="g-display text-[34px] font-bold leading-tight tracking-[-0.01em]">{page}</h1>
      <p className="text-[var(--g-text-muted)]">Not part of this prototype. Status, Indexers, Setup and Playback are.</p>
    </main>
  );
}

function Direction({ screen, state, go }: DirectionProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const [intent, setIntent] = useState<Intent | null>(null);
  useEffect(() => { setStub(null); }, [screen]);

  const open = (p: Where) => {
    const s = pageScreen[p];
    if (s) { setStub(null); go(s); } else setStub(p as Page);
  };
  const current: Where = stub ?? screenPage[screen];
  const setup = screen === 'connect' || state === 'empty';
  const failing = state === 'normal' ? indexers.filter((i) => i.health === 'failing').length : 0;

  const hits = useMemo<Hit[]>(() => {
    const to = (s: Screen, i?: Intent) => () => { setStub(null); go(s); if (i) setIntent(i); };
    return [
      ...(['Setup', ...pages] as Where[]).map((p) => ({ id: `p-${p}`, group: 'Pages' as const, label: p, detail: p === 'Setup' ? 'Step 2 of 3: Connect' : undefined, run: () => open(p) })),
      ...indexers.map((ix) => ({ id: `i-${ix.id}`, group: 'Indexers' as const, label: ix.name, detail: ix.health === 'failing' ? 'Failing' : ix.enabled ? ix.message : 'Off', run: to('indexers', { kind: 'edit', id: ix.id }) })),
      { id: 's-provider', group: 'Settings', label: 'Usenet provider', detail: 'Server, login, connections', run: to('connect') },
      { id: 's-tmdb', group: 'Settings', label: 'TMDB key', detail: 'Title lookups', run: to('indexers', { kind: 'lookup', which: 'tmdb' }) },
      { id: 's-tvdb', group: 'Settings', label: 'TVDB key and PIN', detail: 'Title lookups, optional', run: to('indexers', { kind: 'lookup', which: 'tvdb' }) },
      { id: 's-proxy', group: 'Settings', label: 'Indexer proxy', detail: 'Indexers, Advanced', run: to('indexers', { kind: 'proxy' }) },
      { id: 's-head', group: 'Settings', label: 'Head start', detail: 'Playback', run: to('play') },
      { id: 's-entry', group: 'Settings', label: 'Play entry wording', detail: 'Playback', run: to('play') },
      { id: 'a-add', group: 'Actions', label: 'Add indexer', run: to('indexers', { kind: 'add' }) },
      { id: 'a-cache', group: 'Actions', label: 'Clear cache', detail: 'Status', run: to('status', { kind: 'clearCache' }) },
      { id: 'a-setup', group: 'Actions', label: 'Finish setup', detail: 'Step 2 of 3', run: to('connect') },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);

  const page = stub ? <Stub page={stub} />
    : screen === 'status' ? <StatusPage key={state} state={state} go={go} intent={intent} done={() => setIntent(null)} />
    : screen === 'indexers' ? <IndexersPage key={state} state={state} intent={intent} done={() => setIntent(null)} />
    : screen === 'connect' ? <ConnectPage key={state} state={state} go={go} />
    : <PlayPage />;

  return (
    <PortalCtx.Provider value={root}>
      <div ref={setRoot} className="flex min-h-screen">
        <Sidebar current={current} open={open} setup={setup} failing={failing} />
        <div className="flex min-w-0 flex-1 flex-col">
          <PhoneBar current={current} open={open} setup={setup} />
          <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-8 px-4 pb-28 pt-6 sm:px-10 sm:pt-8">
            <div role="search" className="flex items-center gap-4"><SearchBox hits={hits} /></div>
            {page}
          </div>
        </div>
      </div>
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'G · Sidebar', font: 'Bricolage Grotesque + Public Sans', Direction };
export default mod;
