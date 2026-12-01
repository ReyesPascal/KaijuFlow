// PROTOTYPE, throwaway. Variant J "Aligned cards": E's look, wordmark, band and cards, put in a strict grid.
// A's left sidebar (E's wordmark at its top), D's search at the top of the content, every card the same anatomy.
import './tokens.css';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Menu as MenuIcon, X } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { pages, version } from '../../shared/fixtures';
import { PortalCtx, wrap } from './ui';
import { SearchBox, type Target } from './Search';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

type Page = (typeof pages)[number];
const screenOf: Partial<Record<Page | 'Setup', Screen>> = { Status: 'status', Indexers: 'indexers', Playback: 'play', Setup: 'connect' };
const pageOf: Record<Screen, Page | 'Setup'> = { status: 'Status', indexers: 'Indexers', connect: 'Setup', play: 'Playback' };

/** The wordmark: condensed heavy Bricolage; the i's dot is a play triangle in the accent. */
export function Wordmark({ size = 34 }: { size?: number }) {
  return (
    <span aria-hidden className="j-display relative inline-flex items-baseline font-extrabold leading-none tracking-[-0.02em]" style={{ fontSize: size, fontStretch: '75%' }}>
      Ka
      <span className="relative">
        ı
        <svg viewBox="0 0 10 10" className="absolute left-1/2 -translate-x-1/2" style={{ width: size * 0.2, height: size * 0.2, top: size * 0.08, marginLeft: size * 0.13 }}>
          <path d="M1 0.6 L9.4 5 L1 9.4 Z" fill="var(--j-accent)" />
        </svg>
      </span>
      ju<span className="ml-[0.04em]">Flow</span>
    </span>
  );
}

/** What a page should jump to when it opens (from search or a card's action). `n` makes each request new. */
export type Intent = { at: string; n: number } | null;

function Sidebar({ current, open, state, menu, setMenu, showSetup }: {
  current: Page | 'Setup'; open: (t: Target) => void; state: DirectionProps['state']; menu: boolean; setMenu: (m: boolean) => void; showSetup: boolean;
}) {
  const link = (p: Page | 'Setup', note?: string) => (
    <a key={p} href={`#${p.toLowerCase()}`} aria-current={current === p ? 'page' : undefined}
      onClick={(e) => { e.preventDefault(); open({ page: p }); }}
      className={clsx('flex min-h-10 items-center justify-between gap-3 rounded-[var(--j-radius-sm)] px-3 text-[15px] font-medium',
        current === p ? 'bg-[var(--j-accent-soft)] text-[var(--j-text)] shadow-[inset_3px_0_0_var(--j-accent)]' : 'text-[var(--j-text-muted)] hover:bg-[var(--j-raised)] hover:text-[var(--j-text)]')}>
      {p}
      {note && <span className="text-[13px] font-normal text-[var(--j-text-muted)]">{note}</span>}
    </a>
  );
  return (
    <aside aria-label="KaijuFlow"
      className="border-b border-[var(--j-border)] bg-[var(--j-surface)] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[240px] lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between gap-3 px-4 py-3 lg:px-5 lg:pb-5 lg:pt-6">
        <a href="#status" onClick={(e) => { e.preventDefault(); open({ page: 'Status' }); }} className="flex min-h-11 items-center rounded-[var(--j-radius-sm)] pt-1 text-[var(--j-text)]">
          <Wordmark size={30} />
          <span className="sr-only">KaijuFlow, Status</span>
        </a>
        <button type="button" aria-expanded={menu} aria-controls="j-nav" onClick={() => setMenu(!menu)}
          className="flex min-h-11 items-center gap-2 rounded-[var(--j-radius-sm)] border border-[var(--j-border-strong)] px-3 text-[15px] font-semibold lg:hidden">
          {menu ? <X aria-hidden size={16} /> : <MenuIcon aria-hidden size={16} />}{menu ? 'Close' : current}
        </button>
      </div>
      <nav id="j-nav" aria-label="Pages" className={clsx('flex-col gap-0.5 px-3 pb-3 lg:flex', menu ? 'flex' : 'hidden')}>
        {showSetup && <>{link('Setup', '2 of 3')}<div role="separator" className="mx-3 my-2 h-px bg-[var(--j-border)]" /></>}
        {pages.map((p) => link(p, p === 'Indexers' && state === 'normal' ? '1 failing' : undefined))}
      </nav>
      <div className="mt-auto hidden border-t border-[var(--j-border)] px-5 py-4 text-[13px] text-[var(--j-text-muted)] lg:block">
        <p>Version <span className="tabular-nums">{version.current}</span></p>
        <a href="#version" onClick={(e) => { e.preventDefault(); open({ page: 'Status', at: 'version' }); }}
          className="font-medium text-[var(--j-accent-text)] underline decoration-1 underline-offset-[3px]">{version.available} available</a>
      </div>
    </aside>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <div className={clsx(wrap, 'py-10')}>
      <h1 className="j-display text-[34px] font-bold leading-tight">{page}</h1>
      <p className="mt-2 text-[var(--j-text-muted)]">Not part of this prototype. Status, Indexers, Setup and Playback are.</p>
    </div>
  );
}

function Direction({ screen, state, go }: DirectionProps) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const [menu, setMenu] = useState(false);
  const [intent, setIntent] = useState<Intent>(null);
  useEffect(() => { setStub(null); setMenu(false); }, [screen]);

  const open = (t: Target) => {
    setMenu(false);
    setIntent(t.at ? { at: t.at, n: Date.now() } : null);
    const s = screenOf[t.page];
    if (s) { setStub(null); go(s); } else setStub(t.page as Page);
    if (!t.at) requestAnimationFrame(() => { document.getElementById('j-main')?.focus(); window.scrollTo({ top: 0 }); });
  };
  const current: Page | 'Setup' = stub ?? pageOf[screen];

  return (
    <PortalCtx.Provider value={root}>
      <div ref={setRoot} className="min-h-screen lg:flex">
        <a href="#j-main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-[var(--j-radius-sm)] focus:bg-[var(--j-surface)] focus:px-3 focus:py-2">Skip to content</a>
        <Sidebar current={current} open={open} state={state} menu={menu} setMenu={setMenu} showSetup={screen === 'connect' || state === 'empty'} />
        <div className="flex min-w-0 flex-1 flex-col pb-24">
          <div className="border-b border-[var(--j-border)] bg-[var(--j-surface)]">
            <div role="search" className={clsx(wrap, 'flex min-h-16 items-center py-3')}>
              <SearchBox go={open} />
            </div>
          </div>
          <main id="j-main" tabIndex={-1} className="flex-1 outline-none">
            {stub ? <Stub page={stub} />
              : screen === 'status' ? <StatusPage key={state} state={state} open={open} intent={intent} />
              : screen === 'indexers' ? <IndexersPage key={state} state={state} intent={intent} />
              : screen === 'connect' ? <ConnectPage key={state} state={state} go={go} intent={intent} />
              : <PlayPage />}
          </main>
        </div>
      </div>
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'J · Aligned cards', font: 'Bricolage Grotesque + Public Sans', Direction };
export default mod;
