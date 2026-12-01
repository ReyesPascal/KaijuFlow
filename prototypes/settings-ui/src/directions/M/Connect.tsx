// PROTOTYPE, throwaway. Direction M/F: setup step 2 of 3, "Connect". E's blocks and wording, laid out as A's
// forms: every label in the 200px label column, fields at one left edge, buttons under the fields, state at the
// right end of each block's head.
import { useId, useState } from 'react';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import type { Preset, Screen, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, Field, FormActions, FormRow, SaveResult, StateLine, Toggle, box, focusId, useFakeSave, useIntent, wrap } from './ui';
import { PresetPicker, Steps } from './parts';
import type { Intent } from './index';

function Stepper() {
  const steps = [
    { n: 1, name: 'Create login', state: 'Done', icon: Check },
    { n: 2, name: 'Connect', state: 'Now', icon: null },
    { n: 3, name: 'Try it and install', state: 'Locked until Connect works', icon: Lock },
  ];
  return (
    <ol className={clsx(box, 'grid overflow-hidden md:grid-cols-3')} aria-label="Setup steps">
      {steps.map((s, i) => {
        const now = s.state === 'Now';
        return (
          <li key={s.n} aria-current={now ? 'step' : undefined}
            className={clsx('flex items-start gap-3 px-5 py-3.5', i > 0 && 'border-t border-[var(--m-border)] md:border-l md:border-t-0',
              now && 'shadow-[inset_0_-3px_0_var(--m-accent)]')}>
            <span className={clsx('m-display flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
              now ? 'bg-[var(--m-accent)] text-[var(--m-on-accent)]' : 'border border-[var(--m-border-strong)] text-[var(--m-text-muted)]')}>
              {s.icon ? <s.icon aria-hidden size={14} strokeWidth={2.75} /> : s.n}
            </span>
            <span className="flex flex-col">
              <span className={clsx('font-semibold', s.n === 3 && 'text-[var(--m-text-muted)]')}>{s.name}</span>
              <span className="text-[13px] text-[var(--m-text-muted)]">{s.state}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

type SaveState = ReturnType<typeof useFakeSave>['s'];
function Block({ id, title, optional, s, need, lead, children }: {
  id: string; title: string; optional?: boolean; s: SaveState; need: string; lead: string; children: React.ReactNode;
}) {
  const hid = useId();
  return (
    <section aria-labelledby={hid} id={id} tabIndex={-1} className={clsx(box, 'scroll-mt-24')}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--m-border)] px-5 py-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id={hid} className="m-display text-[20px] font-bold leading-tight">{title}</h2>
          {optional && <span className="rounded-full border border-[var(--m-border-strong)] px-2 text-[13px] text-[var(--m-text-muted)]">Optional</span>}
        </div>
        {s.phase === 'done' && s.ok ? <StateLine tone="ok">Done</StateLine>
          : s.phase === 'done' ? <StateLine tone="danger">Not working yet</StateLine>
          : <span className="text-[13px] text-[var(--m-text-muted)]">{need}</span>}
      </header>
      <div className="flex flex-col gap-4 px-5 py-5">
        <FormRow label="What it is"><p className="max-w-[64ch] text-[var(--m-text-muted)] md:pt-2">{lead}</p></FormRow>
        {children}
      </div>
    </section>
  );
}

export function ConnectPage({ state, go, intent }: { state: ViewState; go: (s: Screen) => void; intent: Intent | null }) {
  const blank = state === 'empty';
  const [f, setF] = useState({
    host: blank ? '' : provider.host, port: blank ? '563' : String(provider.port), tls: provider.tls,
    username: blank ? '' : provider.username, password: blank ? '' : '••••••••••', connections: blank ? '' : String(provider.connections),
  });
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));
  const prov = useFakeSave(state === 'normal' ? { ok: true, text: provider.message } : state === 'error' ? { ok: false, text: errors.provider } : undefined);
  const [tmdbKey, setTmdbKey] = useState(blank ? '' : 'eyJhbGciOiJIUzI1NiJ9.example');
  const tmdb = useFakeSave(state === 'normal' ? { ok: true, text: 'Key works' } : state === 'error' ? { ok: false, text: errors.tmdb } : undefined);
  const [pick, setPick] = useState<Preset | 'manual' | null>(null);
  const [ixKey, setIxKey] = useState(''); const [ixName, setIxName] = useState(''); const [ixUrl, setIxUrl] = useState('');
  const ix = useFakeSave();
  const [tvKey, setTvKey] = useState(''); const [pin, setPin] = useState('');
  const tv = useFakeSave();
  const tlsId = useId();

  useIntent(intent, (t) => focusId(t === 'top' ? 'm-connect-h' : `m-${t}`));

  const passed = (s: SaveState) => s.phase === 'done' && s.ok;
  const ready = passed(prov.s) && passed(tmdb.s) && passed(ix.s);
  const missing = [!passed(prov.s) && 'Usenet provider', !passed(tmdb.s) && 'TMDB key', !passed(ix.s) && 'first indexer'].filter(Boolean) as string[];

  const head = (
    <div className="flex flex-col gap-2">
      <h1 id="m-connect-h" tabIndex={-1} className="m-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Connect KaijuFlow</h1>
      <p className="max-w-[72ch] text-[var(--m-text-muted)]">Three things it needs to find and play releases, and one that helps. Each one is tested when you save. You can leave and come back; what passed stays saved.</p>
    </div>
  );

  if (state === 'loading') {
    return (
      <main className={clsx(wrap, 'flex flex-col gap-8 py-10')}>
        {head}
        <Stepper />
        <div role="status" className={clsx(box, 'px-5 py-4')}><StateLine tone="checking">Loading what you saved so far…</StateLine></div>
      </main>
    );
  }

  const ixLabel = pick && pick !== 'manual' ? pick.name : ixName || 'the indexer';
  return (
    <main className={clsx(wrap, 'flex flex-col gap-8 py-10')}>
      {head}
      <Stepper />

      <Block id="m-provider" title="Usenet provider" s={prov.s} need="Needed"
        lead="Where the releases are downloaded from. The details are in your provider's welcome email or account page.">
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); prov.run(state !== 'error', state === 'error' ? errors.provider : provider.message); }}>
          <Field label="Server address" value={f.host} onChange={set('host')} placeholder="news.yourprovider.com" />
          <Field label="Port" value={f.port} onChange={set('port')} inputMode="numeric" narrow hint="563 with TLS, 119 without." />
          <FormRow label={<span id={tlsId}>Encryption</span>}>
            <span className="flex min-h-10 items-center gap-3">
              <Toggle checked={f.tls} onChange={set('tls')} label="Use TLS (encrypted connection)" />
              <span className="text-[var(--m-text-muted)]">Use TLS. Keep it on.</span>
            </span>
          </FormRow>
          <Field label="Username" value={f.username} onChange={set('username')} />
          <Field label="Password" value={f.password} onChange={set('password')} type="password" />
          <Field label="Connections" value={f.connections} onChange={set('connections')} inputMode="numeric" narrow hint="How many your plan allows. KaijuFlow uses a share of them." />
          <FormActions>
            <Button kind="primary" type="submit" disabled={prov.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={prov.s} busyText="Logging in to your provider…" />
          </FormActions>
        </form>
      </Block>

      <Block id="m-tmdb" title="TMDB key" s={tmdb.s} need="Needed. Free, about two minutes."
        lead="Turns a title into the IDs indexers search by.">
        <FormRow label="How to get it"><div className="md:pt-2"><Steps steps={tmdbSteps} /></div></FormRow>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); tmdb.run(state !== 'error', state === 'error' ? errors.tmdb : 'Key works'); }}>
          <Field label="API Read Access Token" value={tmdbKey} onChange={setTmdbKey} type="password" hint="The long one that starts with eyJ, not the short API key." />
          <FormActions>
            <Button kind="primary" type="submit" disabled={tmdb.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tmdb.s} />
          </FormActions>
        </form>
      </Block>

      <Block id="m-indexer" title="First indexer" s={ix.s} need="Needed. More later on the Indexers page."
        lead="Where KaijuFlow finds releases.">
        {pick === null ? (
          <FormRow label="Find your indexer"><PresetPicker onPick={setPick} onManual={() => setPick('manual')} /></FormRow>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); ix.run(state !== 'error', state === 'error' ? errors.indexerTest : `${ixLabel} is added. The test search worked.`); }}>
            <FormRow label="Indexer">
              <span className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <span><span className="font-semibold">{pick === 'manual' ? 'Entered manually' : pick.name}</span>{pick !== 'manual' && <span className="text-[13px] text-[var(--m-text-muted)]"> {pick.url}</span>}</span>
                <Button kind="quiet" onClick={() => { setPick(null); setIxKey(''); }}>Choose another</Button>
              </span>
            </FormRow>
            {pick === 'manual' && (
              <>
                <Field label="Name" value={ixName} onChange={setIxName} autoFocus />
                <Field label="API address" value={ixUrl} onChange={setIxUrl} placeholder="https://indexer.example/api" hint="Newznab address, usually ending in /api." />
              </>
            )}
            <Field label="API key" value={ixKey} onChange={setIxKey} type="password" autoFocus={pick !== 'manual'}
              hint={pick !== 'manual' ? <>On <a className="text-[var(--m-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : 'On the indexer’s profile or API page.'} />
            <FormActions>
              <Button kind="primary" type="submit" disabled={ix.s.phase === 'busy'}>Add and run a test search</Button>
              <SaveResult s={ix.s} busyText="Running a test search…" />
            </FormActions>
          </form>
        )}
      </Block>

      <Block id="m-tvdb" title="TVDB key" optional s={tv.s} need="Also on the Indexers page."
        lead="Finds more TV releases. Skip it now if you like.">
        <FormRow label="How to get it"><div className="md:pt-2"><Steps steps={tvdbSteps} /></div></FormRow>
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); tv.run(true, 'Key works'); }}>
          <Field label="TVDB key" value={tvKey} onChange={setTvKey} type="password" />
          <Field label="PIN" value={pin} onChange={setPin} inputMode="numeric" narrow hint="Only for subscriber keys." />
          <FormActions>
            <Button type="submit" disabled={tv.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tv.s} />
          </FormActions>
        </form>
      </Block>

      <div className="flex flex-col gap-3 border-t border-[var(--m-border)] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" aria-live="polite" className="text-[var(--m-text-muted)]">
          {ready ? 'Everything needed is connected.' : `Still needed: ${missing.join(', ')}.`}
        </p>
        <Button kind="primary" disabled={!ready} onClick={() => go('status')}>Next: Try it and install</Button>
      </div>
    </main>
  );
}
