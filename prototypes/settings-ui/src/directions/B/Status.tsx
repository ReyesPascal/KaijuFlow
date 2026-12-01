// PROTOTYPE, throwaway. Direction B: Status, the home page. One status line per area, one action where needed.
import { useState } from 'react';
import { ChevronRight, CircleCheck, TriangleAlert, OctagonX, LoaderCircle } from 'lucide-react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Group, Row, State } from './ui';

const VERDICT_ICON = { ok: CircleCheck, warn: TriangleAlert, bad: OctagonX, loading: LoaderCircle };

function Skel({ w }: { w: number }) { return <span className="b-skel" style={{ width: w }} aria-hidden />; }

export function StatusPage({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const v = verdict(state);
  const VI = VERDICT_ICON[v.level];
  const [cache, setCache] = useState<'idle' | 'busy' | 'done'>('idle');
  const clear = () => { setCache('busy'); setTimeout(() => setCache('done'), 600); };

  const failing = indexers.filter((i) => i.health === 'failing');
  const on = indexers.filter((i) => i.enabled);

  return (
    <div className="b-col">
      <header className="b-head">
        <h1 className="b-h1">Status</h1>
        <div className={`b-verdict ${v.level}`} role="status">
          <VI aria-hidden className={v.level === 'loading' ? 'animate-spin motion-reduce:animate-none' : ''} />
          <p>{v.text}</p>
        </div>
      </header>

      {state === 'empty' && (
        <Group title="Setup" id="setup" foot="Setup takes three steps. You can leave and come back; what you saved stays.">
          <Row label="Create login" value={<State tone="ok">Done</State>} />
          <div className="b-row stack">
            <div className="b-row-label"><span className="t">Connect</span><span className="d">Usenet provider, TMDB key and a first indexer</span></div>
            <div className="b-row-value"><button type="button" className="b-btn primary" onClick={() => go('connect')}>Continue setup</button></div>
          </div>
          <Row label="Try it and install" detail="Opens once Connect passes its tests" value={<State tone="off">Cannot start yet</State>} stack />
        </Group>
      )}

      <Group title="Connections" id="conn">
        {state === 'loading' ? (
          ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((l) => <Row key={l} label={l} value={<State tone="wait">Checking…</State>} />)
        ) : (
          <>
            {state === 'error' ? (
              <div className="b-row top stack">
                <div className="b-row-label"><span className="t">AltMount</span><span className="d">{errors.altmount}</span></div>
                <div className="b-row-value"><State tone="bad">Not answering</State></div>
              </div>
            ) : state === 'empty' ? (
              <Row label="AltMount" detail="Built in. KaijuFlow sets it up once Connect is done." value={<State tone="off">Waiting for setup</State>} stack />
            ) : (
              <Row label="AltMount" detail={altmount.detail} value={<State tone="ok">{altmount.message}, {altmount.version}</State>} stack />
            )}

            {state === 'empty' ? (
              <Row label="Usenet provider" value={<State tone="off">Not set</State>} />
            ) : state === 'error' ? (
              <Row label="Usenet provider" detail={provider.host} value={<State tone="wait">Not checked while AltMount is down</State>} stack />
            ) : (
              <Row label="Usenet provider" detail={`${provider.host}, KaijuFlow uses ${provider.kfConnections} of ${provider.connections} connections`} value={<State tone="ok">Connected</State>} stack />
            )}

            {state === 'empty' ? (
              <Row label="Indexers" value={<State tone="off">None added</State>} />
            ) : (
              <>
                <button type="button" className="b-row stack" onClick={() => go('indexers')}>
                  <div className="b-row-label">
                    <span className="t">Indexers</span>
                    <span className="d">{on.length} switched on, {on.length - failing.length} answering</span>
                  </div>
                  <div className="b-row-value">
                    <State tone="warn">{failing.length} failing</State>
                    <ChevronRight className="b-chev" aria-hidden />
                  </div>
                </button>
                {failing.map((f) => (
                  <div className="b-note bad" key={f.id}>
                    <p><strong>{f.name}:</strong> {f.message}. Searches skip it until the key is fixed.</p>
                    <button type="button" className="b-btn" onClick={() => go('indexers')}>Fix {f.name}</button>
                  </div>
                ))}
              </>
            )}

            {state === 'empty' ? (
              <Row label="Title lookups" detail="TMDB key needed; TVDB optional" value={<State tone="off">Not set</State>} stack />
            ) : (
              <Row label="Title lookups" detail={`TVDB: ${titleLookups.tvdb.message}`} value={<State tone="ok">TMDB: {titleLookups.tmdb.message}</State>} stack />
            )}
          </>
        )}
      </Group>

      {state !== 'empty' && (
        <Group title="Today" id="today">
          {state === 'loading' ? (
            <Row label="Plays" value={<Skel w={80} />} />
          ) : (
            <>
              <Row label="Plays" value={<span className="num" style={{ color: 'var(--b-text)' }}>{today.plays}</span>} />
              <Row label="Failed to play" value={<span className="num" style={{ color: 'var(--b-text)' }}>{today.failed}</span>} />
              <Row label="Time to video" detail="Half of today's plays started faster than this" value={<span className="num" style={{ color: 'var(--b-text)' }}>{today.medianSeconds} s</span>} />
            </>
          )}
        </Group>
      )}

      {state !== 'empty' && (
        <Group title="Recent plays" id="plays">
          {state === 'loading'
            ? [0, 1, 2].map((i) => <Row key={i} label={<Skel w={180} />} value={<Skel w={60} />} />)
            : (
              <ul className="contents">
                {plays.map((p) => (
                  <li key={p.title} className="contents">
                    <div className="b-row top stack">
                      <div className="b-row-label">
                        <span className="t">{p.title}</span>
                        <span className="d">{p.detail}</span>
                      </div>
                      <div className="b-row-value">
                        {p.result === 'played'
                          ? <State tone="ok">Played in <span className="num">{p.seconds} s</span></State>
                          : <State tone="bad">Failed</State>}
                        <span className="num" style={{ minWidth: 72 }}>{p.when}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </Group>
      )}

      <Group title="KaijuFlow" id="kf">
        <div className="b-row top stack">
          <div className="b-row-label">
            <span className="t">Version <span className="num">{version.current}</span></span>
            <span className="d">{version.notes}</span>
          </div>
          <div className="b-row-value"><span className="font-medium text-[var(--b-accent-text)]"><span className="num">{version.available}</span> available</span></div>
        </div>
        <div className="b-row stack">
          <div className="b-row-label">
            <span className="t">Cache</span>
            <span className="d">Clears what KaijuFlow saved to answer faster. The next search for each title takes longer.</span>
          </div>
          <div className="b-row-value">
            <span role="status" className="text-[13px]">{cache === 'busy' ? 'Clearing…' : cache === 'done' ? 'Cleared' : ''}</span>
            <button type="button" className="b-btn" onClick={clear} disabled={cache === 'busy'}>Clear cache</button>
          </div>
        </div>
      </Group>
    </div>
  );
}
