// PROTOTYPE, throwaway. Direction B: setup step 2 of 3, "Connect". Each block is one grouped form, tested on Save.
import { useEffect, useId, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { Preset, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Result, State, Switch, useFakeTest } from './ui';
import { IndexerKeyForm, PresetSearch } from './Presets';

function Field({ label, hint, children, id }: { label: string; hint?: string; children: React.ReactNode; id: string }) {
  return (
    <div className="b-row" style={{ display: 'block' }}>
      <div className="b-field">
        <label htmlFor={id}>{label}</label>
        {children}
        {hint && <span className="hint">{hint}</span>}
      </div>
    </div>
  );
}

function Steps({ steps }: { steps: { text: string; link?: string }[] }) {
  return (
    <ol className="b-steps">
      {steps.map((s) => (
        <li key={s.text}>
          <span>
            {s.text}
            {s.link && <> <a href={s.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap">Open<span className="sr-only"> {s.link.replace('https://', '')} in a new tab</span><ExternalLink aria-hidden className="size-3.5" /></a></>}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Block({ title, tag, desc, children, id }: { title: string; tag?: string; desc?: string; children: React.ReactNode; id: string }) {
  return (
    <section className="b-section" aria-labelledby={id}>
      <div className="flex items-baseline gap-3 ml-4 mb-2 flex-wrap">
        <h2 id={id} className="text-[15px] leading-[22px] font-semibold m-0">{title}</h2>
        {tag && <span className="text-[13px] text-[var(--b-text-muted)]">{tag}</span>}
      </div>
      {desc && <p className="b-gfoot" style={{ margin: '-4px 16px 8px' }}>{desc}</p>}
      {children}
    </section>
  );
}

export function ConnectPage({ state }: { state: ViewState }) {
  const fails = state === 'error';
  const filled = state === 'normal' || state === 'error';
  const p = useFakeTest();
  const tm = useFakeTest();
  const tv = useFakeTest();
  const [tls, setTls] = useState(provider.tls);
  const [picked, setPicked] = useState<Preset | 'manual' | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const ids = { host: useId(), port: useId(), user: useId(), pass: useId(), conn: useId(), tmdb: useId(), tvdb: useId(), pin: useId() };

  // "/" jumps to the indexer search.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '/' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
      e.preventDefault(); searchRef.current?.focus();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  if (state === 'loading') {
    return (
      <div className="b-col">
        <h1 className="b-h1">Set up KaijuFlow</h1>
        <div className="b-verdict loading" role="status"><State tone="wait">Loading what you saved…</State></div>
      </div>
    );
  }

  return (
    <div className="b-col">
      <header className="b-head">
        <h1 className="b-h1">Set up KaijuFlow</h1>
        <p className="b-sub">Connect the three things KaijuFlow needs to find and play a title. Each is tested when you save it. You can leave and come back.</p>
      </header>

      <ol className="b-group b-progress" aria-label="Setup steps">
        <li><span className="n">Step 1</span><span className="t">Create login</span><State tone="ok">Done</State></li>
        <li aria-current="step"><span className="n">Step 2 of 3</span><span className="t">Connect</span><span className="text-[13px] leading-[18px]">Provider, TMDB, first indexer</span></li>
        <li><span className="n">Step 3</span><span className="t">Try it and install</span><span className="text-[13px] leading-[18px] text-[var(--b-text-muted)]">Cannot start yet: needs the three tests below to pass</span></li>
      </ol>

      <Block title="Usenet provider" id="c-prov" desc="The account you pay for. KaijuFlow passes it to AltMount, so you enter it only here.">
        <form className="b-group" onSubmit={(e) => { e.preventDefault(); p.run(fails); }}>
          <Field label="Server" id={ids.host}><input id={ids.host} className="b-input" defaultValue={filled ? provider.host : ''} placeholder="news.yourprovider.com" /></Field>
          <Field label="Port" id={ids.port} hint="563 is the usual port with encryption."><input id={ids.port} className="b-input num" inputMode="numeric" defaultValue={filled ? provider.port : 563} style={{ maxWidth: 120 }} /></Field>
          <div className="b-row">
            <div className="b-row-label"><span className="t" id="b-tls">Encrypted connection (TLS)</span><span className="d">Keep on unless your provider says otherwise.</span></div>
            <div className="b-row-value"><Switch checked={tls} onChange={setTls} label="Encrypted connection (TLS)" /></div>
          </div>
          <Field label="Username" id={ids.user}><input id={ids.user} className="b-input" autoComplete="username" defaultValue={filled ? provider.username : ''} /></Field>
          <Field label="Password" id={ids.pass}><input id={ids.pass} className="b-input" type="password" autoComplete="current-password" defaultValue={filled ? 'xxxxxxxxxx' : ''} aria-invalid={p.phase === 'bad'} /></Field>
          <Field label="Connections" id={ids.conn} hint={`How many your plan allows. KaijuFlow uses ${provider.kfConnections} of them.`}>
            <input id={ids.conn} className="b-input num" inputMode="numeric" defaultValue={filled ? provider.connections : ''} style={{ maxWidth: 120 }} />
          </Field>
          <div className="b-formfoot">
            <Result phase={p.phase} ok={provider.message} bad={errors.provider} />
            <button type="submit" className="b-btn primary" disabled={p.phase === 'testing'}>Save and test</button>
          </div>
        </form>
      </Block>

      <Block title="TMDB key" tag="Needed" id="c-tmdb" desc="TMDB turns a title into the IDs indexers search by. The key is free and takes about two minutes.">
        <form className="b-group" onSubmit={(e) => { e.preventDefault(); tm.run(fails); }}>
          <div className="b-row" style={{ display: 'block' }}><Steps steps={tmdbSteps} /></div>
          <Field label="API Read Access Token" id={ids.tmdb}>
            <input id={ids.tmdb} className="b-input" placeholder="eyJ…" autoComplete="off" spellCheck={false} aria-invalid={tm.phase === 'bad'} />
          </Field>
          <div className="b-formfoot">
            <Result phase={tm.phase} ok="Key works" bad={errors.tmdb} />
            <button type="submit" className="b-btn primary" disabled={tm.phase === 'testing'}>Save and test</button>
          </div>
        </form>
      </Block>

      <Block title="First indexer" tag="Needed" id="c-ix" desc="Search for yours. Its address is filled in; you type only the API key. You can add more later on the Indexers page.">
        <PresetSearch ref={searchRef} onPick={setPicked} picked={picked === 'manual' ? 'manual' : picked?.name} />
        {picked && <div className="mt-3"><IndexerKeyForm key={picked === 'manual' ? 'm' : picked.name} preset={picked} fails={fails} /></div>}
      </Block>

      <Block title="TVDB key" tag="Optional" id="c-tvdb" desc="Finds more TV releases. Skip it now and add it later on the Indexers page.">
        <form className="b-group" onSubmit={(e) => { e.preventDefault(); tv.run(false); }}>
          <div className="b-row" style={{ display: 'block' }}><Steps steps={tvdbSteps} /></div>
          <Field label="API key" id={ids.tvdb}><input id={ids.tvdb} className="b-input" autoComplete="off" spellCheck={false} /></Field>
          <Field label="PIN" id={ids.pin} hint="Only for a subscriber key."><input id={ids.pin} className="b-input" autoComplete="off" style={{ maxWidth: 160 }} /></Field>
          <div className="b-formfoot">
            <Result phase={tv.phase} ok="Key works" bad="" />
            <button type="submit" className="b-btn">Save and test</button>
          </div>
        </form>
      </Block>

      <div className="b-section flex items-center justify-end gap-3 flex-wrap">
        <span className="text-[13px] text-[var(--b-text-muted)]">Opens when the provider, TMDB and an indexer pass their tests.</span>
        <button type="button" className="b-btn primary" aria-disabled="true">Next: Try it and install</button>
      </div>
    </div>
  );
}
