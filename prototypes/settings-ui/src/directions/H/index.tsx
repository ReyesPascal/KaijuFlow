// PROTOTYPE, throwaway. Variant H "Compact": E's top bar, wordmark, type and colours, with a search box;
// a one-line verdict strip on Status; everything below in A-style aligned tables at A's density.
import './tokens.css';
import './h.css';
import { useContext, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { indexers, pages } from '../../shared/fixtures';
import { PortalCtx } from './ui';
import { TopSearch, type Hit } from './Search';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

type Page = (typeof pages)[number];
const pageScreen: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers' };

/** What a search result asks a page to open once it is showing. */
export type Intent =
  | { kind: 'add' } | { kind: 'edit'; id: string } | { kind: 'lookup'; which: 'tmdb' | 'tvdb' } | { kind: 'proxy' }
  | { kind: 'clear-cache' } | { kind: 'focus'; target: string };

/** E's wordmark: condensed heavy Bricolage; the i's dot is a play triangle in the accent. */
export function Wordmark({ size = 26 }: { size?: number }) {
  return (
    <span aria-hidden className="h-display relative inline-flex items-baseline font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: size, fontStretch: '75%' }}>
      Ka
      <span className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 -translate-x-1/2" style={{ width: size * 0.2, height: size * 0.2, top: size * 0.08, marginLeft: size * 0.13 }}>
          <path d="M1 0.6 L9.4 5 L1 9.4 Z" fill="var(--h-accent)" />
        </svg>
      </span>
      ju<span className="ml-[0.04em]">Flow</span>
    </span>
  );
}

function TopBar({ current, open, hits }: { current: Page | null; open: (p: Page) => void; hits: Hit[] }) {
  const item = (p: Page) => (
    <a
      key={p}
      href={`#${p.toLowerCase()}`}
      aria-current={current === p ? 'page' : undefined}
      onClick={(e) => { e.preventDefault(); open(p); }}
      className={clsx(
        'relative flex min-h-9 items-center rounded-[var(--h-radius-sm)] px-2.5 text-[14px] font-medium',
        current === p
          ? 'text-[var(--h-text)] after:absolute after:inset-x-2.5 after:-bottom-[9px] after:h-[3px] after:rounded-full after:bg-[var(--h-accent)]'
          : 'text-[var(--h-text-muted)] hover:bg-[var(--h-raised)] hover:text-[var(--h-text)]',
      )}
    >
      {p}
    </a>
  );
  return (
    <header className="border-b border-[var(--h-border)] bg-[var(--h-surface)]">
      <div className="h-wrap flex flex-wrap items-center gap-x-5 gap-y-2 py-2">
        <a href="#status" onClick={(e) => { e.preventDefault(); open('Status'); }}
          className="flex min-h-10 items-center rounded-[var(--h-radius-sm)] pr-1 pt-1 text-[var(--h-text)]">
          <Wordmark />
          <span className="sr-only">KaijuFlow, Status</span>
        </a>
        <nav aria-label="Pages" className="hidden flex-1 lg:block">
          <div className="flex items-center gap-0.5">{pages.map(item)}</div>
        </nav>
        <div className="ml-auto lg:hidden">
          <Menu.Root>
            <Menu.Trigger className="flex min-h-11 items-center gap-1.5 rounded-[var(--h-radius-sm)] border border-[var(--h-border-strong)] px-3 text-[14px] font-semibold">
              {current ?? 'Setup'}
              <ChevronDown aria-hidden size={16} />
            </Menu.Trigger>
            <PortalMenu current={current} open={open} />
          </Menu.Root>
        </div>
        <div className="order-last w-full lg:order-none lg:w-auto">
          <TopSearch hits={hits} />
        </div>
      </div>
    </header>
  );
}

function PortalMenu({ current, open }: { current: Page | null; open: (p: Page) => void }) {
  const container = useContext(PortalCtx);
  return (
    <Menu.Portal container={container}>
      <Menu.Positioner sideOffset={6} align="end" className="z-50">
        <Menu.Popup aria-label="Pages" className="h-pop min-w-[220px] rounded-[var(--h-radius)] border border-[var(--h-border)] bg-[var(--h-surface)] p-1 text-[var(--h-text)] shadow-[0_12px_32px_rgb(0_0_0/.2)]">
          {pages.map((p) => (
            <Menu.Item key={p} onClick={() => open(p)}
              className={clsx('flex min-h-11 cursor-pointer items-center justify-between rounded-[var(--h-radius-sm)] px-3 text-[14px] outline-none data-[highlighted]:bg-[var(--h-raised)]', current === p && 'font-semibold')}>
              {p}
              {current === p && <span className="text-[13px] text-[var(--h-text-muted)]">This page</span>}
            </Menu.Item>
          ))}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <main className="h-wrap py-6">
      <div className="h-pagehead"><div><h1>{page}</h1><p>Not part of this prototype. Status, Indexers, setup and the Play entry are.</p></div></div>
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
  const to = (s: Screen, i?: Intent) => { setStub(null); go(s); setIntent(i ?? null); };
  const current: Page | null = stub ?? (screen === 'status' ? 'Status' : screen === 'indexers' ? 'Indexers' : null);

  const hits = useMemo<Hit[]>(() => [
    ...pages.map((p) => ({ id: `p-${p}`, group: 'Pages' as const, label: p, run: () => open(p) })),
    { id: 'p-setup', group: 'Pages', label: 'Setup', detail: 'Step 2 of 3, Connect', run: () => to('connect') },
    { id: 'p-play', group: 'Pages', label: 'Play entry wording', detail: 'How the player shows it', words: 'stremio stream', run: () => to('play') },
    ...indexers.map((ix) => ({ id: `i-${ix.id}`, group: 'Indexers' as const, label: ix.name,
      detail: ix.health === 'failing' ? 'Failing' : ix.enabled ? ix.message : 'Switched off', words: ix.url, run: () => to('indexers', { kind: 'edit', id: ix.id }) })),
    { id: 's-provider', group: 'Settings', label: 'Usenet provider', detail: 'Server, login, connections', words: 'password host port tls', run: () => to('connect', { kind: 'focus', target: 'provider' }) },
    { id: 's-tmdb', group: 'Settings', label: 'TMDB key', detail: 'Title lookups', words: 'api token', run: () => to('indexers', { kind: 'lookup', which: 'tmdb' }) },
    { id: 's-tvdb', group: 'Settings', label: 'TVDB key', detail: 'Title lookups, optional', words: 'api pin', run: () => to('indexers', { kind: 'lookup', which: 'tvdb' }) },
    { id: 's-proxy', group: 'Settings', label: 'Indexer proxy', detail: 'Indexers, Advanced', words: 'socks', run: () => to('indexers', { kind: 'proxy' }) },
    { id: 'a-add', group: 'Actions', label: 'Add indexer', run: () => to('indexers', { kind: 'add' }) },
    { id: 'a-fix', group: 'Actions', label: 'Fix NZBGeek', detail: 'Paste a new API key', run: () => to('indexers', { kind: 'edit', id: 'ng' }) },
    { id: 'a-cache', group: 'Actions', label: 'Clear cache', detail: 'On Status', run: () => to('status', { kind: 'clear-cache' }) },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], []);

  const take = () => { const i = intent; setIntent(null); return i; };

  return (
    <PortalCtx.Provider value={root}>
      <div ref={setRoot} className="min-h-screen pb-24">
        <TopBar current={current} open={open} hits={hits} />
        {stub ? <Stub page={stub} />
          : screen === 'status' ? <StatusPage key={state} state={state} go={go} intent={intent} take={take} />
          : screen === 'indexers' ? <IndexersPage key={state} state={state} intent={intent} take={take} />
          : screen === 'connect' ? <ConnectPage key={state} state={state} go={go} intent={intent} take={take} />
          : <PlayPage />}
      </div>
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'H · Compact', font: 'Bricolage Grotesque + Public Sans', Direction };
export default mod;
