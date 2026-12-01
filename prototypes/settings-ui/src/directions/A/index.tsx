// PROTOTYPE, throwaway. Direction A "Console": narrow sidebar, full-width content, tables, hairlines.
// Dense Public Sans, cool grey, one blue accent, 4px radius. The Status heading is the verdict itself.
import '@fontsource-variable/public-sans';
import './tokens.css';
import './a.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { pages, version } from '../../shared/fixtures';
import { PortalCtx } from './ui';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlaybackPage } from './Play';

type Page = (typeof pages)[number];
const screenOf: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers', Playback: 'play' };
const pageOf: Record<Screen, Page | 'Setup'> = { status: 'Status', indexers: 'Indexers', connect: 'Setup', play: 'Playback' };

function Direction({ screen, state, go }: DirectionProps) {
  const portal = useRef<HTMLDivElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => { setStub(null); setMenu(false); }, [screen]);

  const current: Page | 'Setup' = stub ?? pageOf[screen];
  const setupOpen = screen === 'connect' || state === 'empty';

  const open = (p: Page) => {
    const s = screenOf[p];
    setMenu(false);
    if (s) { setStub(null); go(s); } else setStub(p);
  };
  const href = (s: Screen) => `?d=A&s=${s}&state=${state}`;

  let body: ReactNode;
  if (stub) body = <Stub page={stub} />;
  else if (screen === 'status') body = <StatusPage state={state} go={go} openPage={open} />;
  else if (screen === 'indexers') body = <IndexersPage state={state} />;
  else if (screen === 'connect') body = <ConnectPage state={state} />;
  else body = <PlaybackPage state={state} />;

  return (
    <PortalCtx.Provider value={portal}>
      <div className="a-root">
        <a className="a-skip" href="#a-main">Skip to content</a>
        <aside className={`a-side ${menu ? 'open' : ''}`} aria-label="KaijuFlow">
          <div className="a-brand"><span className="a-brand-mark" aria-hidden>K</span>KaijuFlow</div>
          <button type="button" className="a-btn a-menu-btn" aria-expanded={menu} aria-controls="a-nav" onClick={() => setMenu((m) => !m)}>
            <Menu size={16} aria-hidden />{menu ? 'Close menu' : 'Menu'}
          </button>
          <nav className="a-nav" id="a-nav" aria-label="Pages">
            {setupOpen && (
              <>
                <a href={href('connect')} aria-current={current === 'Setup' ? 'page' : undefined}
                  onClick={(e) => { e.preventDefault(); setStub(null); setMenu(false); go('connect'); }}>
                  Setup<span className="a-nav-note">2 of 3</span>
                </a>
                <div className="a-nav-sep" role="separator" />
              </>
            )}
            {pages.map((p) => (
              <a key={p} href={screenOf[p] ? href(screenOf[p]!) : `#${p.toLowerCase()}`} aria-current={current === p ? 'page' : undefined}
                onClick={(e) => { e.preventDefault(); open(p); }}>
                {p}
                {p === 'Indexers' && state === 'normal' && <span className="a-nav-note">1 failing</span>}
              </a>
            ))}
          </nav>
          <div className="a-side-foot">
            Version {version.current}<br />
            <a href="#update" onClick={(e) => { e.preventDefault(); setStub(null); go('status'); }}>{version.available} available</a>
          </div>
        </aside>
        <main className="a-main" id="a-main" tabIndex={-1}>
          {body}
        </main>
        <div ref={portal} className="a-portal" />
      </div>
    </PortalCtx.Provider>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <div className="a-content">
      <div className="a-head"><div className="a-head-text"><h1 className="a-h1">{page}</h1>
        <p className="a-sub">Not part of this prototype. Status, Indexers, Setup and Playback are built.</p></div></div>
    </div>
  );
}

const mod: DirectionModule = { name: 'Console', font: 'Public Sans', Direction };
export default mod;
