// PROTOTYPE, throwaway. Direction E "Brand-forward": a top bar carrying the KaijuFlow wordmark,
// a big verdict band on Status, cards only where items are mixed. Bricolage Grotesque + Public Sans.
import './tokens.css';
import { useContext, useState } from 'react';
import clsx from 'clsx';
import { Menu } from '@base-ui/react/menu';
import { ChevronDown } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { pages } from '../../shared/fixtures';
import { PortalCtx } from './ui';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

type Page = (typeof pages)[number];
const pageScreen: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers' };

/** The wordmark: condensed heavy Bricolage; the i's dot is a play triangle in the accent. */
export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden className="e-display relative inline-flex items-baseline font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: size, fontStretch: '75%' }}>
      Ka
      <span className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 -translate-x-1/2" style={{ width: size * 0.2, height: size * 0.2, top: size * 0.08, marginLeft: size * 0.13 }}>
          <path d="M1 0.6 L9.4 5 L1 9.4 Z" fill="var(--e-accent)" />
        </svg>
      </span>
      ju<span className="ml-[0.04em]">Flow</span>
    </span>
  );
}

function TopBar({ current, open, setup }: { current: Page | null; open: (p: Page) => void; setup: boolean }) {
  const item = (p: Page) => (
    <a
      key={p}
      href={`#${p.toLowerCase()}`}
      aria-current={current === p ? 'page' : undefined}
      onClick={(e) => { e.preventDefault(); open(p); }}
      className={clsx(
        'relative flex min-h-11 items-center rounded-[var(--e-radius-sm)] px-3 text-[15px] font-medium',
        current === p
          ? 'text-[var(--e-text)] after:absolute after:inset-x-3 after:-bottom-[9px] after:h-[3px] after:rounded-full after:bg-[var(--e-accent)]'
          : 'text-[var(--e-text-muted)] hover:bg-[var(--e-raised)] hover:text-[var(--e-text)]',
      )}
    >
      {p}
    </a>
  );
  return (
    <header className="border-b border-[var(--e-border)] bg-[var(--e-surface)]">
      <div className="mx-auto flex max-w-[1180px] items-center gap-6 px-4 py-2 sm:px-5">
        <a
          href="#status"
          onClick={(e) => { e.preventDefault(); open('Status'); }}
          className="flex min-h-12 items-center rounded-[var(--e-radius-sm)] pr-1 pt-1 text-[var(--e-text)]"
         
        >
          <Wordmark />
          <span className="sr-only">KaijuFlow, Status</span>
        </a>
        <nav aria-label="Pages" className="hidden flex-1 lg:block">
          <div className="flex items-center gap-0.5">{pages.map(item)}</div>
        </nav>
        {setup && <p className="ml-auto hidden text-[13px] text-[var(--e-text-muted)] lg:block">Setup, step 2 of 3</p>}
        <div className="ml-auto lg:hidden">
          <Menu.Root>
            <Menu.Trigger className="flex min-h-11 items-center gap-1.5 rounded-[var(--e-radius-sm)] border border-[var(--e-border-strong)] px-3 text-[15px] font-semibold">
              {current ?? 'Setup'}
              <ChevronDown aria-hidden size={16} />
            </Menu.Trigger>
            <PortalMenu current={current} open={open} />
          </Menu.Root>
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
        <Menu.Popup aria-label="Pages" className="e-pop min-w-[220px] rounded-[var(--e-radius)] border border-[var(--e-border)] bg-[var(--e-surface)] p-1.5 text-[var(--e-text)] shadow-[0_12px_32px_rgb(0_0_0/.2)]">
          {pages.map((p) => (
            <Menu.Item
              key={p}
              onClick={() => open(p)}
              className={clsx(
                'flex min-h-11 cursor-pointer items-center justify-between rounded-[var(--e-radius-sm)] px-3 text-[15px] outline-none data-[highlighted]:bg-[var(--e-raised)]',
                current === p && 'font-semibold',
              )}
            >
              {p}
              {current === p && <span className="text-[13px] text-[var(--e-text-muted)]">This page</span>}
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
      <h1 className="e-display text-[34px] font-bold leading-tight">{page}</h1>
      <p className="mt-2 text-[var(--e-text-muted)]">Not part of this prototype. Status, Indexers, setup and the Play entry are.</p>
    </main>
  );
}

function Direction({ screen, state, go }: DirectionProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const open = (p: Page) => {
    const s = pageScreen[p];
    if (s) { setStub(null); go(s); } else setStub(p);
  };
  const current: Page | null = stub ?? (screen === 'status' ? 'Status' : screen === 'indexers' ? 'Indexers' : null);

  return (
    <PortalCtx.Provider value={root}>
      <div ref={setRoot} className="min-h-screen pb-24">
        <TopBar current={current} open={open} setup={screen === 'connect' && !stub} />
        {stub ? <Stub page={stub} />
          : screen === 'status' ? <StatusPage key={state} state={state} go={go} />
          : screen === 'indexers' ? <IndexersPage key={state} state={state} />
          : screen === 'connect' ? <ConnectPage key={state} state={state} go={go} />
          : <PlayPage />}
      </div>
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'Brand-forward', font: 'Bricolage Grotesque + Public Sans', Direction };
export default mod;
