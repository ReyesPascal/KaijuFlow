// PROTOTYPE, throwaway. Direction A: setup step 2 "Connect". Label-left forms in hairline panels, each tested on Save.
import { useRef, useState } from 'react';
import { Check, Lock } from 'lucide-react';
import type { Preset, ViewState } from '../../shared/types';
import { errors, presets, provider, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Field, PresetSearch, ResultLine, StateWord, Toggle, useFakeTest, useSlashFocus } from './ui';

const andList = (xs: string[]) => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

export function ConnectPage({ state }: { state: ViewState }) {
  const prov = useFakeTest();
  const tmdb = useFakeTest();
  const ix = useFakeTest();
  const tvdb = useFakeTest();
  const [tls, setTls] = useState(provider.tls);
  const [picked, setPicked] = useState<Preset | null>(null);
  const [manual, setManual] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const keyRef = useRef<HTMLInputElement | null>(null);
  useSlashFocus(searchRef, !picked && !manual);

  const bad = state === 'error';
  const filled = state !== 'empty';
  // Normal: the provider was saved and passed before; error: it failed. TMDB and the indexer are still to do.
  const provResult = prov.result ?? (state === 'normal' ? { level: 'ok' as const, text: provider.message } : state === 'error' ? { level: 'bad' as const, text: errors.provider } : null);
  const done = { provider: provResult?.level === 'ok', tmdb: tmdb.result?.level === 'ok', indexer: ix.result?.level === 'ok' };
  const left = [!done.provider && 'Usenet provider', !done.tmdb && 'TMDB key', !done.indexer && 'first indexer'].filter(Boolean) as string[];

  if (state === 'loading') {
    return <div className="a-content"><h1 className="a-h1">Connect</h1><p className="a-meta" role="status"><StateWord level="loading">Loading what you saved so far…</StateWord></p></div>;
  }

  return (
    <div className="a-content">
      <div className="a-head"><div className="a-head-text">
        <h1 className="a-h1">Connect</h1>
        <p className="a-sub">KaijuFlow needs three things before it can play: your Usenet provider, a TMDB key and one indexer. Each is tested when you save it. You can leave and come back; what passed stays saved.</p>
      </div></div>

      <ol className="a-steps" aria-label="Setup">
        <li className="done"><span className="a-step-num" aria-hidden><Check size={12} strokeWidth={3} /></span>
          <span><span className="a-step-name">Create login</span><span className="a-step-note">Done</span></span></li>
        <li aria-current="step"><span className="a-step-num" aria-hidden>2</span>
          <span><span className="a-step-name">Connect</span><span className="a-step-note">{left.length ? `${3 - left.length} of 3 passed` : 'All 3 passed'}</span></span></li>
        <li><span className="a-step-num" aria-hidden><Lock size={11} strokeWidth={2.5} /></span>
          <span><span className="a-step-name">Try it and install</span>
            <span className="a-step-note">{left.length ? `Locked until ${andList(left.map((x) => `the ${x}`))} ${left.length > 1 ? 'pass' : 'passes'}` : 'Ready'}</span></span></li>
      </ol>

      {/* Usenet provider */}
      <form className="a-form" aria-labelledby="a-c-prov" onSubmit={(e) => { e.preventDefault(); prov.run(bad ? { level: 'bad', text: errors.provider } : { level: 'ok', text: provider.message }, 'Saving and connecting…'); }}>
        <div className="a-form-head"><h2 className="a-h2" id="a-c-prov">Usenet provider</h2><ResultLine result={provResult} /></div>
        <Field id="a-p-host" label="Server"><input id="a-p-host" className="a-input" defaultValue={filled ? provider.host : ''} placeholder="news.your-provider.com" /></Field>
        <Field id="a-p-port" label="Port" hint="563 for TLS, 119 without"><input id="a-p-port" className="a-input short" inputMode="numeric" defaultValue={filled ? provider.port : 563} /></Field>
        <div className="a-field"><span className="a-label" aria-hidden>Encryption</span><div><Toggle label="Use TLS" checked={tls} onChange={setTls} /></div></div>
        <Field id="a-p-user" label="Username"><input id="a-p-user" className="a-input" defaultValue={filled ? provider.username : ''} autoComplete="off" /></Field>
        <Field id="a-p-pass" label="Password" error={bad && !prov.result ? errors.provider : undefined}>
          <input id="a-p-pass" type="password" className="a-input" defaultValue={filled ? 'hunter2hunter2' : ''} aria-invalid={bad && !prov.result ? true : undefined} aria-describedby={bad ? 'a-p-pass-err' : undefined} />
        </Field>
        <Field id="a-p-conn" label="Connections" hint="How many your plan allows. KaijuFlow uses up to 12 of them for checks.">
          <input id="a-p-conn" className="a-input short" inputMode="numeric" defaultValue={filled ? provider.connections : ''} />
        </Field>
        <div className="a-actions a-indent"><button type="submit" className="a-btn primary">Save and test</button></div>
      </form>

      {/* TMDB */}
      <form className="a-form" aria-labelledby="a-c-tmdb" onSubmit={(e) => { e.preventDefault(); tmdb.run(bad ? { level: 'bad', text: errors.tmdb } : { level: 'ok', text: titleLookups.tmdb.message }); }}>
        <div className="a-form-head"><h2 className="a-h2" id="a-c-tmdb">TMDB key</h2><span className="a-meta">Required. Free. About 5 minutes.</span></div>
        <div className="a-field"><span className="a-label">How to get it</span>
          <ol className="a-walk">{tmdbSteps.map((s) => <li key={s.text}>{s.link ? <a className="a-link" href={s.link} target="_blank" rel="noreferrer">{s.text}</a> : s.text}</li>)}</ol></div>
        <Field id="a-t-key" label="API Read Access Token">
          <input id="a-t-key" className="a-input" placeholder="eyJ…" autoComplete="off" />
        </Field>
        <div className="a-actions a-indent"><button type="submit" className="a-btn primary">Save and test</button><ResultLine result={tmdb.result} /></div>
      </form>

      {/* First indexer */}
      <form className="a-form" aria-labelledby="a-c-ix" onSubmit={(e) => { e.preventDefault(); ix.run(bad ? { level: 'bad', text: errors.indexerTest } : { level: 'ok', text: 'Added. Test search answered.' }, 'Adding and running a test search…'); }}>
        <div className="a-form-head"><h2 className="a-h2" id="a-c-ix">First indexer</h2><span className="a-meta">Add more later on the Indexers page.</span></div>
        {!picked && !manual ? (
          <>
            <PresetSearch presets={presets} inputRef={searchRef} label="Find your indexer" onPick={(p) => { setPicked(p); window.setTimeout(() => keyRef.current?.focus(), 0); }} />
            <p className="a-indent" style={{ margin: 0 }}><span className="a-or">Not in the list? </span><button type="button" className="a-btn quiet" onClick={() => setManual(true)}>Enter manually</button></p>
          </>
        ) : (
          <>
            {picked ? (
              <div className="a-field"><span className="a-label">Indexer</span>
                <div><strong>{picked.name}</strong> <span className="a-meta">{picked.url}</span>{' '}
                  <button type="button" className="a-btn quiet" onClick={() => { setPicked(null); ix.setResult(null); }}>Change</button></div></div>
            ) : (
              <>
                <Field id="a-i-name" label="Name"><input id="a-i-name" className="a-input" autoFocus /></Field>
                <Field id="a-i-url" label="API address" hint="Usually ends in /api"><input id="a-i-url" className="a-input" placeholder="https://" /></Field>
              </>
            )}
            <Field id="a-i-key" label="API key" hint={picked ? <>On your <a className="a-link" href={picked.website} target="_blank" rel="noreferrer">{picked.name} profile page</a>.</> : 'On the indexer’s profile or API page.'}>
              <input id="a-i-key" ref={keyRef} className="a-input" placeholder="Paste your API key" autoComplete="off" />
            </Field>
            <div className="a-actions a-indent"><button type="submit" className="a-btn primary">Add and run a test search</button><ResultLine result={ix.result} /></div>
          </>
        )}
      </form>

      {/* TVDB, optional */}
      <form className="a-form" aria-labelledby="a-c-tvdb" onSubmit={(e) => { e.preventDefault(); tvdb.run({ level: 'ok', text: 'Saved. Key works' }); }}>
        <div className="a-form-head"><h2 className="a-h2" id="a-c-tvdb">TVDB key <span className="a-meta" style={{ fontWeight: 400 }}>(optional)</span></h2><span className="a-meta">{titleLookups.tvdb.message}</span></div>
        <div className="a-field"><span className="a-label">How to get it</span>
          <ol className="a-walk">{tvdbSteps.map((s) => <li key={s.text}>{s.link ? <a className="a-link" href={s.link} target="_blank" rel="noreferrer">{s.text}</a> : s.text}</li>)}</ol></div>
        <Field id="a-v-key" label="API key"><input id="a-v-key" className="a-input" autoComplete="off" /></Field>
        <Field id="a-v-pin" label="PIN" hint="Only for subscriber keys."><input id="a-v-pin" className="a-input short" inputMode="numeric" autoComplete="off" /></Field>
        <div className="a-actions a-indent"><button type="submit" className="a-btn">Save and test</button><ResultLine result={tvdb.result} /></div>
      </form>

      <div className="a-actions" style={{ borderTop: '1px solid var(--a-border)', paddingTop: 16 }}>
        {left.length === 0
          ? <button type="button" className="a-btn primary">Next: Try it and install</button>
          : <span className="a-meta">Step 3 opens when {andList(left.map((x) => `the ${x}`))} {left.length > 1 ? 'have' : 'has'} passed. TVDB can wait.</span>}
      </div>
    </div>
  );
}
