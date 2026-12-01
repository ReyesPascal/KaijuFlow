// PROTOTYPE, throwaway. Direction A: Status. The heading is the verdict; areas are a table of states in words.
import { useState, type ReactNode } from 'react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { StateIcon, StateWord, useFakeTest, ResultLine, type Level } from './ui';

type Row = { area: string; level: Level; state: ReactNode; detail?: ReactNode; checked: string; action?: ReactNode };

export function StatusPage({ state, go, openPage }: { state: ViewState; go: (s: Screen) => void; openPage: (p: 'Usenet') => void }) {
  const v = verdict(state);
  const level: Level = v.level === 'loading' ? 'loading' : v.level;
  const cache = useFakeTest();
  const recheck = useFakeTest();

  const failing = indexers.filter((i) => i.health === 'failing');
  const on = indexers.filter((i) => i.enabled);
  const answering = indexers.filter((i) => i.health === 'ok');
  const open = (s: Screen) => (e: React.MouseEvent) => { e.preventDefault(); go(s); };

  const rows: Row[] = state === 'loading'
    ? ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((area) => ({ area, level: 'loading', state: 'Checking…', checked: 'now' }))
    : state === 'empty'
      ? [
        { area: 'AltMount', level: 'ok', state: altmount.message, detail: altmount.detail, checked: 'just now' },
        { area: 'Usenet provider', level: 'off', state: 'Not set up', checked: '–' },
        { area: 'Indexers', level: 'off', state: 'None added', checked: '–' },
        { area: 'Title lookups', level: 'off', state: 'TMDB key missing', checked: '–' },
      ]
      : [
        state === 'error'
          ? { area: 'AltMount', level: 'bad', state: 'Not answering', detail: errors.altmount, checked: 'just now',
            action: <button type="button" className="a-btn primary" onClick={() => recheck.run({ level: 'bad', text: 'Still not answering' }, 'Checking…')}>Check again</button> }
          : { area: 'AltMount', level: 'ok', state: altmount.message, detail: `${altmount.detail} ${altmount.version}.`, checked: '2 min ago' },
        { area: 'Usenet provider', level: 'ok', state: provider.message, detail: `${provider.host}, KaijuFlow uses ${provider.kfConnections} of them.`, checked: '2 min ago',
          action: <a className="a-btn quiet" href="#usenet" onClick={(e) => { e.preventDefault(); openPage('Usenet'); }}>Open</a> },
        { area: 'Indexers', level: 'warn', state: `${answering.length} answering, ${failing.length} failing, ${indexers.length - on.length} off`,
          detail: <>{failing[0].name}: {failing[0].message}</>, checked: failing[0].lastCheck,
          action: state === 'error' ? <a className="a-btn quiet" href="?d=A&s=indexers" onClick={open('indexers')}>Open</a>
            : <a className="a-btn primary" href="?d=A&s=indexers" onClick={open('indexers')}>Fix {failing[0].name}</a> },
        { area: 'Title lookups', level: 'ok', state: `TMDB: ${titleLookups.tmdb.message}`, detail: `TVDB: ${titleLookups.tvdb.message}`, checked: '2 min ago',
          action: <a className="a-btn quiet" href="?d=A&s=indexers" onClick={open('indexers')}>Open</a> },
      ];

  return (
    <div className="a-content">
      <div className={`a-verdict ${level}`}>
        <h1 className="a-h1"><StateIcon level={level} size={18} />{v.text}</h1>
        {state === 'empty' && (
          <div className="a-actions"><a className="a-btn primary" href="?d=A&s=connect" onClick={open('connect')}>Continue setup</a>
            <span className="a-meta">Step 2 of 3: connect your Usenet provider, TMDB and a first indexer.</span></div>
        )}
        {state === 'error' && <p className="a-sub" style={{ color: 'var(--a-text)' }}>Searching still works. Plays start again once AltMount answers.</p>}
        {state === 'error' && recheck.result && <div className="a-actions"><ResultLine result={recheck.result} /></div>}
      </div>

      <section className="a-section" aria-labelledby="a-areas">
        <div className="a-section-head"><h2 className="a-h2" id="a-areas">Connections</h2></div>
        <div className="a-table-wrap">
          <table className="a-table">
            <thead><tr><th scope="col">Area</th><th scope="col">State</th><th scope="col">Last check</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.area} className={r.level === 'bad' ? 'a-row-bad' : undefined}>
                  <td className="a-name" style={{ width: 168 }}>{r.area}</td>
                  <td><StateWord level={r.level}>{r.state}</StateWord>{r.detail && <span className="a-msg">{r.detail}</span>}</td>
                  <td className="a-muted" data-label="Last check" style={{ whiteSpace: 'nowrap', width: 120 }}>{r.checked}</td>
                  <td className="a-cell-action">{r.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="a-section" aria-labelledby="a-plays">
        <div className="a-section-head">
          <h2 className="a-h2" id="a-plays">Recent plays</h2>
          {state === 'normal' || state === 'error' ? (
            <dl className="a-kv" aria-label="Today">
              <div><dt>Today</dt><dd>{today.plays} plays</dd></div>
              <div><dt>Failed</dt><dd>{today.failed}</dd></div>
              <div><dt>Median time to video</dt><dd>{today.medianSeconds} s</dd></div>
            </dl>
          ) : null}
        </div>
        {state === 'loading' ? (
          <p className="a-meta" role="status">Loading recent plays…</p>
        ) : state === 'empty' ? (
          <p className="a-meta">No plays yet. Each play shows here with how long it took and which Source played.</p>
        ) : (
          <div className="a-table-wrap">
            <table className="a-table">
              <thead><tr><th scope="col">Title</th><th scope="col">When</th><th scope="col">Result</th><th scope="col">What happened</th></tr></thead>
              <tbody>
                {plays.map((p) => (
                  <tr key={p.title + p.when} className={p.result === 'failed' ? 'a-row-bad' : undefined}>
                    <td className="a-name">{p.title}</td>
                    <td className="a-muted" data-label="When" style={{ whiteSpace: 'nowrap' }}>{p.when}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {p.result === 'played' ? <StateWord level="ok">Played in {p.seconds} s</StateWord> : <StateWord level="bad">Did not play</StateWord>}
                    </td>
                    <td className={p.result === 'failed' ? undefined : 'a-muted'} style={p.result === 'failed' ? { color: 'var(--a-danger)' } : undefined}>{p.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="a-section" aria-labelledby="a-maint">
        <div className="a-section-head"><h2 className="a-h2" id="a-maint">This install</h2></div>
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              <tr>
                <td className="a-name" style={{ width: 168 }}>Version</td>
                <td>{version.current}. <strong>{version.available} available:</strong> {version.notes}</td>
                <td className="a-cell-action"><a className="a-btn quiet" href="#update">How to update</a></td>
              </tr>
              <tr>
                <td className="a-name">Cache</td>
                <td>{cache.result ? <ResultLine result={cache.result} /> : <span className="a-muted">Remembered search results. Clearing makes the next search of each title fresh.</span>}</td>
                <td className="a-cell-action"><button type="button" className="a-btn" onClick={() => cache.run({ level: 'ok', text: 'Cache cleared' }, 'Clearing…')}>Clear cache</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
