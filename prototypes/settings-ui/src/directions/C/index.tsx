// PROTOTYPE, throwaway. Direction C "Document": no sidebar, top tabs, one centred column that reads like a page.
import '@fontsource-variable/atkinson-hyperlegible-next';
import './tokens.css';
import './c.css';
import { useEffect, useState } from 'react';
import type { DirectionModule, DirectionProps, Screen } from '../../shared/types';
import { pages } from '../../shared/fixtures';
import { Status } from './Status';
import { Indexers } from './Indexers';
import { Connect } from './Connect';
import { Play } from './Play';

type Page = (typeof pages)[number];
const pageScreen: Partial<Record<Page, Screen>> = { Status: 'status', Indexers: 'indexers', Playback: 'play' };

function Direction({ screen, state, go }: DirectionProps) {
  const [stub, setStub] = useState<Page | null>(null);
  useEffect(() => setStub(null), [screen]);
  const current: Page | null = stub ?? (screen === 'status' ? 'Status' : screen === 'indexers' ? 'Indexers' : screen === 'play' ? 'Playback' : null);
  const href = (s: Screen) => { const q = new URLSearchParams(location.search); q.set('s', s); return `?${q}`; };
  const wide = screen === 'play' && !stub;

  return (
    <div className={`c-root${wide ? ' c-wide' : ''}`}>
      <header className="c-header">
        <div className="c-header-inner">
          <p className="c-name">KaijuFlow{screen === 'connect' && !stub ? <span className="c-name-note">Setup</span> : null}</p>
          <nav aria-label="Pages">
            <ul className="c-tabs">
              {pages.map((p) => {
                const s = pageScreen[p];
                return (
                  <li key={p}>
                    <a href={s ? href(s) : '#'} aria-current={current === p ? 'page' : undefined}
                      onClick={(e) => { e.preventDefault(); if (s) { setStub(null); go(s); } else setStub(p); }}>
                      {p}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>
      <main className="c-main" aria-busy={state === 'loading'}>
        {stub ? <Stub page={stub} go={go} /> :
          screen === 'status' ? <Status state={state} go={go} openPage={setStub} /> :
          screen === 'indexers' ? <Indexers state={state} /> :
          screen === 'connect' ? <Connect state={state} /> :
          <Play />}
      </main>
    </div>
  );
}

function Stub({ page, go }: { page: Page; go: (s: Screen) => void }) {
  return (
    <>
      <h1 className="c-lead">{page}</h1>
      <p className="c-lead-after">This page is not part of the prototype.</p>
      {page === 'Playback' && (
        <p className="c-p" style={{ marginTop: 24 }}>
          <button type="button" className="c-linkbtn" onClick={() => go('play')}>See how a player shows the Play entry</button>
        </p>
      )}
    </>
  );
}

const mod: DirectionModule = { name: 'Document', font: 'Atkinson Hyperlegible Next', Direction };
export default mod;
