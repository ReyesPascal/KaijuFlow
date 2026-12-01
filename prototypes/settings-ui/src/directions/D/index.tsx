// PROTOTYPE, throwaway. Direction D "Keyboard-first": a command palette (Ctrl K / ⌘K) is the main way to move,
// pages are a list pane beside a detail pane, and every shortcut is shown where it applies.
import '@fontsource-variable/inter';
import './tokens.css';
import './d.css';
import { useEffect, useRef, useState } from 'react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { pages, version } from '../../shared/fixtures';
import { Keys, MOD } from './ui';
import { Palette, type Command } from './Palette';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';
import { indexers } from '../../shared/fixtures';

export type Page = (typeof pages)[number] | 'Setup';
export interface Ctx extends DirectionProps {
  /** What to select when a page opens (an area, an indexer id, "add"). */
  intent: string | null;
  open: (p: Page, intent?: string) => void;
  announce: (text: string) => void;
}

const SCREEN_OF: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers', Setup: 'connect' };
const GKEY: Record<string, Page> = { s: 'Status', i: 'Indexers', u: 'Usenet', r: 'Results', p: 'Playback', n: 'Install', a: 'Account' };
const GOF: Record<string, string> = Object.fromEntries(Object.entries(GKEY).map(([k, v]) => [v, k.toUpperCase()]));

function typing(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

function Direction(p: DirectionProps) {
  const [stub, setStub] = useState<Page | null>(null);
  const [intent, setIntent] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [note, setNote] = useState('');
  const [gWait, setGWait] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const gTimer = useRef<number | undefined>(undefined);

  // The current page as the rail shows it.
  const current: Page = stub ?? (p.screen === 'status' ? 'Status' : p.screen === 'indexers' ? 'Indexers' : p.screen === 'connect' ? 'Setup' : 'Playback');

  const open = (pg: Page, it?: string) => {
    setIntent(it ?? null);
    const s = SCREEN_OF[pg];
    if (s) { setStub(null); p.go(s); }
    else if (pg === 'Playback') { setStub(null); p.go('play'); }
    else setStub(pg);
    requestAnimationFrame(() => document.getElementById('d-main')?.focus({ preventScroll: false }));
  };
  const announce = (t: string) => setNote(t);

  useEffect(() => { setStub(null); }, [p.screen]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((x) => !x); return; }
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey || palette) return;
      if (e.key === '/') {
        const s = root.current?.querySelector<HTMLInputElement>('[data-d-search]');
        e.preventDefault();
        if (s) s.focus(); else setPalette(true);
        return;
      }
      if (gWait) {
        const pg = GKEY[e.key.toLowerCase()];
        setGWait(false); clearTimeout(gTimer.current);
        if (pg) { e.preventDefault(); open(pg); }
        return;
      }
      if (e.key === 'g' || e.key === 'G') {
        setGWait(true); clearTimeout(gTimer.current);
        gTimer.current = window.setTimeout(() => setGWait(false), 1200);
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const commands: Command[] = [
    ...pages.map((pg) => ({ id: `go-${pg}`, group: 'Go to', label: pg, keys: ['G', GOF[pg]], run: () => open(pg) })),
    { id: 'go-setup', group: 'Go to', label: 'Setup', detail: 'Step 2 of 3: Connect', run: () => open('Setup') },
    { id: 'go-play', group: 'Go to', label: 'Play entry wording', detail: 'Playback', run: () => open('Playback') },
    { id: 'add', group: 'Indexers', label: 'Add indexer', run: () => open('Indexers', 'add') },
    ...indexers.map((ix) => ({ id: `ix-${ix.id}`, group: 'Indexers', label: ix.name, detail: ix.message, run: () => open('Indexers', ix.id) })),
    { id: 'tmdb', group: 'Indexers', label: 'TMDB key', detail: 'Title lookups', run: () => open('Indexers', 'tmdb') },
    { id: 'tvdb', group: 'Indexers', label: 'TVDB key', detail: 'Title lookups, optional', run: () => open('Indexers', 'tvdb') },
    { id: 'proxy', group: 'Indexers', label: 'Indexer proxy', detail: 'Advanced', run: () => open('Indexers', 'proxy') },
    { id: 'plays', group: 'Status', label: 'Recent plays', run: () => open('Status', 'plays') },
    { id: 'update', group: 'Status', label: `Version ${version.available} available`, run: () => open('Status', 'kf') },
    { id: 'cache', group: 'Actions', label: 'Clear cache', detail: 'Searches run fresh next time', run: () => announce('Cache cleared. The next search for each title asks the indexers again.') },
  ];

  const ctx: Ctx = { ...p, intent, open, announce };

  return (
    <div className="d-root" ref={root}>
      <a className="d-skip" href="#d-main">Skip to content</a>
      <header className="d-top">
        <span className="d-mark">KaijuFlow</span>
        <button type="button" className="d-cmd" onClick={() => setPalette(true)} aria-haspopup="dialog">
          <span className="d-cmd-text">Go to a page, an indexer or an action…</span>
          <span className="d-cmd-short">Commands</span>
          <Keys k={[MOD, 'K']} />
        </button>
        <button type="button" className="d-top-note" onClick={() => open('Status', 'kf')}>
          {version.available} available
        </button>
      </header>

      <div className="d-body">
        <nav className="d-rail" aria-label="Pages">
          {p.screen === 'connect' && (
            <a href="#" className="d-rail-item" aria-current="page" onClick={(e) => { e.preventDefault(); open('Setup'); }}>
              <span>Setup</span><span className="d-rail-aside">2 of 3</span>
            </a>
          )}
          {pages.map((pg) => (
            <a key={pg} href="#" className="d-rail-item" aria-current={current === pg ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); open(pg); }}>
              <span>{pg}</span>
              <Keys k={['G', GOF[pg]]} />
            </a>
          ))}
        </nav>

        <main id="d-main" tabIndex={-1} className="d-main">
          {stub ? <Stub page={stub} /> :
            p.screen === 'status' ? <StatusPage key={`s-${intent}`} {...ctx} /> :
            p.screen === 'indexers' ? <IndexersPage key={`i-${intent}`} {...ctx} /> :
            p.screen === 'connect' ? <ConnectPage {...ctx} /> :
            <PlayPage {...ctx} />}
        </main>
      </div>

      <footer className="d-foot">
        <p role="status" className="d-foot-note">{gWait ? 'G pressed: now S, I, U, R, P, N or A' : note}</p>
        <div className="d-foot-keys" aria-label="Keyboard shortcuts">
          <span><Keys k={[MOD, 'K']} /> Commands</span>
          <span><Keys k={['G']} /><span className="d-then">then</span><Keys k={['S']} /> Go to a page</span>
          <span><Keys k={['↑', '↓']} /> Move in a list</span>
          <span><Keys k={['/']} /> Search</span>
          <span><Keys k={['Esc']} /> Close</span>
        </div>
      </footer>

      <Palette open={palette} setOpen={setPalette} commands={commands} container={root} />
    </div>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <section className="d-stub">
      <h1 className="d-h1">{page}</h1>
      <p className="d-muted">Not part of this prototype. Press <Keys k={[MOD, 'K']} /> to go somewhere else.</p>
    </section>
  );
}

const mod: DirectionModule = { name: 'Keyboard-first', font: 'Inter', Direction };
export default mod;
