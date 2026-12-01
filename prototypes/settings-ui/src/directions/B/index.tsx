// PROTOTYPE, throwaway. Direction B, "System settings": a sidebar of labelled pages, inset grouped lists,
// label left and control right. IBM Plex Sans, neutral grey, teal accent.
import '@fontsource-variable/ibm-plex-sans';
import './tokens.css';
import './styles.css';
import { useEffect, useRef, useState } from 'react';
import { Activity, ListTree, Server, SlidersHorizontal, Play, Download, UserRound, Menu } from 'lucide-react';
import type { DirectionModule, DirectionProps, Screen, ViewState } from '../../shared/types';
import { pages, version } from '../../shared/fixtures';
import { PortalCtx, Sheet, SheetClose } from './ui';
import { StatusPage } from './Status';
import { IndexersPage } from './Indexers';
import { ConnectPage } from './Connect';
import { PlayPage } from './Play';

type Page = (typeof pages)[number];
const ICONS: Record<Page, typeof Activity> = {
  Status: Activity, Indexers: ListTree, Usenet: Server, Results: SlidersHorizontal, Playback: Play, Install: Download, Account: UserRound,
};
const SCREEN_OF: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers' };

function pageNote(p: Page, state: ViewState): { text: string; warn?: boolean } | null {
  if (state === 'loading') return null;
  if (state === 'empty') return p === 'Status' ? { text: 'Setup', warn: true } : null;
  if (p === 'Indexers' && state === 'normal') return { text: '1 failing', warn: true };
  if (p === 'Status' && state === 'error') return { text: 'Problem', warn: true };
  return null;
}

function Nav({ current, state, onPick }: { current: Page | null; state: ViewState; onPick: (p: Page) => void }) {
  return (
    <nav aria-label="Pages" className="b-nav">
      {pages.map((p) => {
        const I = ICONS[p];
        const note = pageNote(p, state);
        return (
          <button key={p} type="button" aria-current={current === p ? 'page' : undefined} onClick={() => onPick(p)}>
            <I aria-hidden />
            <span>{p}</span>
            {note && <span className={`b-navnote${note.warn ? ' warn' : ''}`}>{note.text}</span>}
          </button>
        );
      })}
    </nav>
  );
}

function Stub({ page }: { page: Page }) {
  return (
    <div className="b-col">
      <h1 className="b-h1">{page}</h1>
      <p className="b-sub">Not part of this prototype. Status, Indexers, setup (Connect) and the Play entry are.</p>
    </div>
  );
}

function Direction({ screen, state, go }: DirectionProps) {
  const [portal, setPortal] = useState<HTMLElement | null>(null);
  const [stub, setStub] = useState<Page | null>(null);
  const [menu, setMenu] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => setStub(null), [screen]);

  const current: Page | null = stub ?? (screen === 'status' ? 'Status' : screen === 'indexers' ? 'Indexers' : null);
  const pick = (p: Page) => {
    setMenu(false);
    const s = SCREEN_OF[p];
    if (s) { setStub(null); go(s); } else setStub(p);
    mainRef.current?.focus();
  };

  let body: React.ReactNode;
  if (stub) body = <Stub page={stub} />;
  else if (screen === 'status') body = <StatusPage state={state} go={go} />;
  else if (screen === 'indexers') body = <IndexersPage state={state} />;
  else if (screen === 'connect') body = <ConnectPage state={state} />;
  else body = <PlayPage />;

  return (
    <PortalCtx.Provider value={portal}>
      <div className="b-app">
        <aside className="b-side">
          <div className="b-brand">KaijuFlow<small>Settings</small></div>
          <Nav current={current} state={state} onPick={pick} />
          <p className="b-side-foot">Version <span className="num">{version.current}</span></p>
        </aside>
        <header className="b-topbar">
          <div className="b-brand" style={{ padding: 0 }}>KaijuFlow</div>
          <button type="button" className="b-btn" onClick={() => setMenu(true)} aria-haspopup="dialog">
            <Menu aria-hidden /> {current ?? 'Pages'}
          </button>
        </header>
        <main className="b-main" ref={mainRef} tabIndex={-1} style={{ outline: 'none' }}>{body}</main>
      </div>
      <Sheet open={menu} onOpenChange={setMenu} title="Pages" foot={<SheetClose className="b-btn">Close</SheetClose>}>
        <Nav current={current} state={state} onPick={pick} />
      </Sheet>
      <div ref={setPortal} />
    </PortalCtx.Provider>
  );
}

const mod: DirectionModule = { name: 'System settings', font: 'IBM Plex Sans', Direction };
export default mod;
