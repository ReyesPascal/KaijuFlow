// PROTOTYPE, throwaway. Direction C: setup step 2 "Connect". A GOV.UK-style task list on top, then the four parts in order.
import { useRef, useState } from 'react';
import type { Preset, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { PresetFinder, SaveButton, SaveResult, Tag, useFakeSave, useSlashFocus, type SaveState } from './ui';

export function Connect({ state }: { state: ViewState }) {
  const err = state === 'error';
  const filled = state === 'normal' || err;
  const [prov, runProv] = useFakeSave(state === 'normal' ? { phase: 'ok', text: provider.message + '.' } : err ? { phase: 'bad', text: errors.provider } : { phase: 'idle' });
  const [tmdb, runTmdb] = useFakeSave(err ? { phase: 'bad', text: errors.tmdb } : { phase: 'idle' });
  const [ix, runIx] = useFakeSave();
  const [tvdb, runTvdb] = useFakeSave();
  const [missing, setMissing] = useState<string[] | null>(null);
  const summary = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useSlashFocus(search);

  if (state === 'loading') {
    return (
      <>
        <p className="c-stepline">Step 2 of 3</p>
        <h1 className="c-lead">Connect</h1>
        <p className="c-lead-after" role="status">Loading what you have entered so far…</p>
      </>
    );
  }

  const done = (s: SaveState) => s.phase === 'ok';
  const word = (s: SaveState, optional = false) =>
    done(s) ? <Tag tone="ok">Done</Tag> : s.phase === 'bad' ? <Tag tone="bad">Not working</Tag> : optional ? <Tag>Optional</Tag> : <Tag>Not done</Tag>;
  const result = (bad: string, ok: string): (() => SaveState) => () => (err ? { phase: 'bad', text: bad } : { phase: 'ok', text: ok });

  const next = () => {
    const left = [
      !done(prov) && 'Usenet provider: save and test your login.',
      !done(tmdb) && 'TMDB key: paste the key and test it.',
      !done(ix) && 'First indexer: add one and run the test search.',
    ].filter(Boolean) as string[];
    setMissing(left);
    setTimeout(() => summary.current?.focus(), 0);
  };

  return (
    <>
      <p className="c-stepline">Step 2 of 3</p>
      <h1 className="c-lead">Connect</h1>
      <p className="c-lead-after">KaijuFlow needs three things to play: your Usenet provider, a TMDB key and one indexer. Each is tested when you save it.</p>

      <h2 className="c-h2">Setup</h2>
      <ol className="c-tasks" aria-label="Setup steps">
        <li className="c-task"><span className="c-task-name">1. Create login</span><Tag tone="ok">Completed</Tag></li>
        <li className="c-task"><span className="c-task-name" aria-current="step">2. Connect</span><Tag tone="warn">In progress</Tag></li>
        <li className="c-task">
          <span className="c-task-name">3. Try it and install</span><Tag>Cannot start yet</Tag>
          <p className="c-task-why">Opens when the Usenet provider, TMDB key and first indexer all pass their tests.</p>
        </li>
      </ol>

      {/* 1. Usenet provider */}
      <section aria-labelledby="c-s-prov" id="c-prov">
        <div className="c-setup-head"><h2 className="c-h2" id="c-s-prov">Usenet provider</h2>{word(prov)}</div>
        <p className="c-section-intro">The details are in your provider’s welcome email or account page.</p>
        <form onSubmit={(e) => { e.preventDefault(); runProv(result(errors.provider, provider.message + '.')); }}>
          <div className="c-field-row">
            <div className="c-field">
              <label className="c-label" htmlFor="c-p-host">Server address</label>
              <input id="c-p-host" className="c-input" defaultValue={filled ? provider.host : ''} placeholder="news.yourprovider.com" autoComplete="off" />
            </div>
            <div className="c-field c-field-narrow">
              <label className="c-label" htmlFor="c-p-port">Port</label>
              <input id="c-p-port" className="c-input" inputMode="numeric" defaultValue={filled ? provider.port : 563} />
            </div>
          </div>
          <label className="c-check"><input type="checkbox" defaultChecked={provider.tls} /> Use an encrypted connection (TLS)</label>
          <div className="c-field-row">
            <div className="c-field">
              <label className="c-label" htmlFor="c-p-user">Username</label>
              <input id="c-p-user" className="c-input" defaultValue={filled ? provider.username : ''} autoComplete="off" />
            </div>
            <div className="c-field">
              <label className="c-label" htmlFor="c-p-pass">Password</label>
              <input id="c-p-pass" className="c-input" type="password" defaultValue={filled ? 'password' : ''} autoComplete="off"
                aria-invalid={prov.phase === 'bad'} aria-describedby={prov.phase === 'bad' ? 'c-p-msg' : undefined} />
            </div>
          </div>
          <div className="c-field">
            <label className="c-label" htmlFor="c-p-conn">Connections</label>
            <span className="c-hint" id="c-p-conn-hint">The most your plan allows at once.</span>
            <input id="c-p-conn" className="c-input c-input-short" inputMode="numeric" defaultValue={filled ? provider.connections : ''} aria-describedby="c-p-conn-hint" />
          </div>
          <div className="c-row-actions"><SaveButton s={prov}>Save and test</SaveButton></div>
          <div id="c-p-msg"><SaveResult s={prov} okTitle="Saved." /></div>
        </form>
      </section>

      {/* 2. TMDB */}
      <section aria-labelledby="c-s-tmdb" id="c-tmdb">
        <div className="c-setup-head"><h2 className="c-h2" id="c-s-tmdb">TMDB key</h2>{word(tmdb)}</div>
        <p className="c-section-intro">KaijuFlow uses TMDB to look up titles. The key is free and takes about five minutes.</p>
        <ol className="c-steps">
          {tmdbSteps.map((s) => (
            <li key={s.text}>{s.link ? <a href={s.link} target="_blank" rel="noreferrer">{s.text}<span className="c-sr"> (opens in a new tab)</span></a> : s.text}</li>
          ))}
        </ol>
        <form onSubmit={(e) => { e.preventDefault(); runTmdb(result(errors.tmdb, 'Key works.')); }}>
          <div className="c-field">
            <label className="c-label" htmlFor="c-t-key">API Read Access Token</label>
            <input id="c-t-key" className="c-input" autoComplete="off" defaultValue={err ? 'eyJhbGciOiJIUzI1NiJ9.short' : ''}
              aria-invalid={tmdb.phase === 'bad'} aria-describedby={tmdb.phase === 'bad' ? 'c-t-msg' : undefined} />
          </div>
          <div className="c-row-actions"><SaveButton s={tmdb}>Save and test</SaveButton></div>
          <div id="c-t-msg"><SaveResult s={tmdb} okTitle="Saved." /></div>
        </form>
      </section>

      {/* 3. First indexer */}
      <section aria-labelledby="c-s-ix" id="c-ix">
        <div className="c-setup-head"><h2 className="c-h2" id="c-s-ix">First indexer</h2>{word(ix)}</div>
        <p className="c-section-intro">Pick yours from the list and paste only its API key. You can add more later on the Indexers page.</p>
        <FirstIndexer s={ix} run={(r) => runIx(err ? () => ({ phase: 'bad', text: errors.indexerTest }) : r)} searchRef={search} />
      </section>

      {/* 4. TVDB, optional */}
      <section aria-labelledby="c-s-tvdb" id="c-tvdb">
        <div className="c-setup-head"><h2 className="c-h2" id="c-s-tvdb">TVDB key</h2>{word(tvdb, true)}</div>
        <p className="c-section-intro">Optional. It helps find more TV releases. You can skip it and add it later.</p>
        <ol className="c-steps">
          {tvdbSteps.map((s) => (
            <li key={s.text}>{s.link ? <a href={s.link} target="_blank" rel="noreferrer">{s.text}<span className="c-sr"> (opens in a new tab)</span></a> : s.text}</li>
          ))}
        </ol>
        <form onSubmit={(e) => { e.preventDefault(); runTvdb(() => ({ phase: 'ok', text: 'Key works.' })); }}>
          <div className="c-field-row">
            <div className="c-field">
              <label className="c-label" htmlFor="c-v-key">Key</label>
              <input id="c-v-key" className="c-input" autoComplete="off" />
            </div>
            <div className="c-field c-field-narrow">
              <label className="c-label" htmlFor="c-v-pin">PIN</label>
              <input id="c-v-pin" className="c-input" inputMode="numeric" autoComplete="off" aria-describedby="c-v-pin-hint" />
            </div>
          </div>
          <span className="c-hint" id="c-v-pin-hint" style={{ marginTop: -12 }}>PIN only for a subscriber key.</span>
          <div className="c-row-actions"><SaveButton s={tvdb}>Save and test</SaveButton></div>
          <SaveResult s={tvdb} okTitle="Saved." />
        </form>
      </section>

      <div className="c-setup-head" style={{ display: 'block' }}>
        <button type="button" className="c-btn c-btn-primary" onClick={next}>Continue to step 3: Try it and install</button>
        {missing && missing.length > 0 && (
          <div className="c-error-summary" tabIndex={-1} ref={summary} role="alert">
            <strong>Step 3 opens when these are done:</strong>
            <ul>{missing.map((m) => <li key={m}><a href={`#${m.startsWith('Usenet') ? 'c-prov' : m.startsWith('TMDB') ? 'c-tmdb' : 'c-ix'}`}>{m}</a></li>)}</ul>
          </div>
        )}
        {missing && missing.length === 0 && (
          <div role="status" ref={summary} tabIndex={-1}><p className="c-p" style={{ marginTop: 16 }}>All three pass. Step 3 is open (not part of this prototype).</p></div>
        )}
      </div>
    </>
  );
}

function FirstIndexer({ s, run, searchRef }: { s: SaveState; run: (r: () => SaveState) => void; searchRef: React.RefObject<HTMLInputElement | null> }) {
  const [pick, setPick] = useState<Preset | 'manual' | null>(null);
  if (!pick) return <PresetFinder id="c-setup-search" inputRef={searchRef} onPick={setPick} onManual={() => setPick('manual')} />;
  const nm = pick === 'manual' ? 'the indexer' : pick.name;
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(() => ({ phase: 'ok', text: `The test search answered. ${pick === 'manual' ? 'The indexer' : nm} is added.` })); }}>
      {pick === 'manual' ? (
        <>
          <div className="c-field"><label className="c-label" htmlFor="c-i-name">Name</label><input id="c-i-name" className="c-input c-input-mid" autoFocus /></div>
          <div className="c-field">
            <label className="c-label" htmlFor="c-i-url">Address</label>
            <span className="c-hint" id="c-i-url-hint">The indexer’s API address, usually ending in /api.</span>
            <input id="c-i-url" className="c-input" aria-describedby="c-i-url-hint" />
          </div>
        </>
      ) : (
        <p className="c-chosen">
          <strong>{pick.name}</strong><span className="c-muted c-small">{pick.url}</span>
          <button type="button" className="c-linkbtn" onClick={() => setPick(null)}>Choose another</button>
        </p>
      )}
      <div className="c-field">
        <label className="c-label" htmlFor="c-i-key">API key</label>
        <span className="c-hint" id="c-i-key-hint">
          {pick === 'manual' ? 'On your profile page at the indexer’s website.'
            : <>On your <a href={pick.website} target="_blank" rel="noreferrer">{pick.name} profile page<span className="c-sr"> (opens in a new tab)</span></a>.</>}
        </span>
        <input id="c-i-key" className="c-input c-input-mid" autoComplete="off" autoFocus={pick !== 'manual'} aria-describedby="c-i-key-hint" aria-invalid={s.phase === 'bad'} />
      </div>
      <div className="c-row-actions"><SaveButton s={s}>Add and run a test search</SaveButton></div>
      <SaveResult s={s} okTitle="Added." />
    </form>
  );
}
