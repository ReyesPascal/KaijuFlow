// PROTOTYPE, throwaway. Variant H: setup step 2 of 3, "Connect". A compact step strip, then one aligned
// form box per block (label column left, control right), each tested on Save with the result in words.
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import type { Preset, Screen, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, FormRow, Input, SaveResult, Section, StateLine, Toggle, useFakeSave } from './ui';
import { PresetPicker, Steps } from './parts';
import type { Intent } from './index';

function Stepper() {
  const steps = [
    { n: 1, name: 'Create login', state: 'Done', icon: Check },
    { n: 2, name: 'Connect', state: 'Now', icon: null },
    { n: 3, name: 'Try it and install', state: 'Locked until the three needed tests pass', icon: Lock },
  ];
  return (
    <ol className="grid overflow-hidden rounded-[var(--h-radius)] border border-[var(--h-border)] bg-[var(--h-surface)] sm:grid-cols-3" aria-label="Setup steps">
      {steps.map((s) => {
        const now = s.state === 'Now';
        return (
          <li key={s.n} aria-current={now ? 'step' : undefined}
            className={clsx('flex items-center gap-3 border-[var(--h-border)] px-3 py-2 [&+&]:border-t sm:[&+&]:border-l sm:[&+&]:border-t-0',
              now && 'bg-[var(--h-accent-soft)]')}>
            <span className={clsx('h-display flex size-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
              now ? 'bg-[var(--h-accent)] text-[var(--h-on-accent)]' : 'border border-[var(--h-border-strong)] text-[var(--h-text-muted)]')}>
              {s.icon ? <s.icon aria-hidden size={13} strokeWidth={2.75} /> : s.n}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold">Step {s.n}: {s.name}</span>
              <span className="text-[13px] text-[var(--h-text-muted)]">{s.state}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

type Save = ReturnType<typeof useFakeSave>;
const passed = (s: Save['s']) => s.phase === 'done' && !!s.ok;

function Block({ title, tag, save, lead, children, id }: { title: string; tag: 'Needed' | 'Optional'; save: Save; lead: string; children: React.ReactNode; id?: string }) {
  return (
    <Section title={title} id={id}
      note={<>{tag}. {lead}</>}
      end={passed(save.s) ? <StateLine tone="ok">Done</StateLine> : undefined}>
      {children}
    </Section>
  );
}

export function ConnectPage({ state, go, intent, take }: { state: ViewState; go: (s: Screen) => void; intent: Intent | null; take: () => Intent | null }) {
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

  useEffect(() => {
    if (intent?.kind === 'focus' && intent.target === 'provider') {
      take();
      setTimeout(() => (document.getElementById('h-host') as HTMLInputElement | null)?.focus(), 50);
    }
  }, [intent, take]);

  const ready = passed(prov.s) && passed(tmdb.s) && passed(ix.s);
  const missing = [!passed(prov.s) && 'Usenet provider', !passed(tmdb.s) && 'TMDB key', !passed(ix.s) && 'first indexer'].filter(Boolean) as string[];

  const head = (
    <div className="h-pagehead">
      <div>
        <h1>Connect KaijuFlow</h1>
        <p>Three things it needs to find and play releases, and one that helps. Each is tested when you save; what passed stays saved.</p>
      </div>
    </div>
  );

  if (state === 'loading') {
    return (
      <main className="h-wrap flex flex-col gap-6 py-6">
        {head}
        <Stepper />
        <div role="status" className="rounded-[var(--h-radius)] border border-[var(--h-border)] bg-[var(--h-surface)] px-4 py-3"><StateLine tone="checking">Loading what you saved so far…</StateLine></div>
      </main>
    );
  }

  const ixLabel = pick && pick !== 'manual' ? pick.name : ixName || 'the indexer';
  return (
    <main className="h-wrap flex flex-col gap-6 py-6">
      {head}
      <Stepper />

      <Block title="Usenet provider" tag="Needed" save={prov} lead="From your provider's welcome email or account page.">
        <form className="h-form" onSubmit={(e) => { e.preventDefault(); prov.run(state !== 'error', state === 'error' ? errors.provider : provider.message); }}>
          <FormRow label="Server address" id="h-host"><Input id="h-host" value={f.host} onChange={set('host')} placeholder="news.yourprovider.com" className="max-w-[420px]" /></FormRow>
          <FormRow label="Port" id="h-port"><Input id="h-port" value={f.port} onChange={set('port')} inputMode="numeric" className="num max-w-[120px]" /></FormRow>
          <FormRow label="Encrypted connection" hint="Keep on. Port 563 is the usual one with TLS.">
            <span className="pt-1"><Toggle checked={f.tls} onChange={set('tls')} label="Encrypted connection (TLS)" /></span>
          </FormRow>
          <FormRow label="Username" id="h-user"><Input id="h-user" value={f.username} onChange={set('username')} className="max-w-[420px]" /></FormRow>
          <FormRow label="Password" id="h-pass"><Input id="h-pass" type="password" value={f.password} onChange={set('password')} className="max-w-[420px]" invalid={prov.s.phase === 'done' && !prov.s.ok} /></FormRow>
          <FormRow label="Connections" id="h-conn" hint={`How many your plan allows. KaijuFlow uses ${provider.kfConnections} of them.`}>
            <Input id="h-conn" value={f.connections} onChange={set('connections')} inputMode="numeric" className="num max-w-[120px]" hasHint />
          </FormRow>
          <div className="foot">
            <Button kind="primary" type="submit" disabled={prov.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={prov.s} busyText="Logging in to your provider…" />
          </div>
        </form>
      </Block>

      <Block title="TMDB key" tag="Needed" save={tmdb} lead="Free. Turns a title into the IDs indexers search by. About two minutes.">
        <form className="h-form" onSubmit={(e) => { e.preventDefault(); tmdb.run(state !== 'error', state === 'error' ? errors.tmdb : 'Key works'); }}>
          <FormRow label="How to get it"><Steps steps={tmdbSteps} /></FormRow>
          <FormRow label="API Read Access Token" id="h-tmdb" hint="The long one that starts with eyJ, not the short API key.">
            <Input id="h-tmdb" type="password" value={tmdbKey} onChange={setTmdbKey} hasHint invalid={tmdb.s.phase === 'done' && !tmdb.s.ok} />
          </FormRow>
          <div className="foot">
            <Button kind="primary" type="submit" disabled={tmdb.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tmdb.s} />
          </div>
        </form>
      </Block>

      <Block title="First indexer" tag="Needed" save={ix} lead="Where KaijuFlow finds releases. Add more later on the Indexers page.">
        <form className="h-form" onSubmit={(e) => { e.preventDefault(); if (pick) ix.run(state !== 'error', state === 'error' ? errors.indexerTest : `${ixLabel} is added. The test search worked.`); }}>
          {pick === null ? (
            <FormRow label="Indexer" note="Pick yours; its address is filled in">
              <PresetPicker onPick={setPick} onManual={() => setPick('manual')} />
            </FormRow>
          ) : (
            <>
              <FormRow label="Indexer">
                <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-[7px]">
                  <span className="font-semibold">{pick === 'manual' ? 'Entered manually' : pick.name}</span>
                  {pick !== 'manual' && <span className="text-[13px] text-[var(--h-text-muted)]">{pick.url}</span>}
                  <Button kind="quiet" onClick={() => { setPick(null); setIxKey(''); }}>Choose another</Button>
                </span>
              </FormRow>
              {pick === 'manual' && (
                <>
                  <FormRow label="Name" id="h-ixname"><Input id="h-ixname" value={ixName} onChange={setIxName} autoFocus className="max-w-[420px]" /></FormRow>
                  <FormRow label="API address" id="h-ixurl"><Input id="h-ixurl" value={ixUrl} onChange={setIxUrl} placeholder="https://indexer.example/api" className="max-w-[420px]" /></FormRow>
                </>
              )}
              <FormRow label="API key" id="h-ixkey"
                hint={pick !== 'manual' ? <>On <a className="font-medium text-[var(--h-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : 'On the indexer’s profile or API page.'}>
                <Input id="h-ixkey" type="password" value={ixKey} onChange={setIxKey} autoFocus={pick !== 'manual'} className="max-w-[420px]" hasHint invalid={ix.s.phase === 'done' && !ix.s.ok} />
              </FormRow>
            </>
          )}
          <div className="foot">
            <Button kind="primary" type="submit" disabled={!pick || ix.s.phase === 'busy'}>Add and run a test search</Button>
            <SaveResult s={ix.s} busyText="Running a test search…" />
            {!pick && <span className="text-[13px] text-[var(--h-text-muted)]">Pick an indexer first.</span>}
          </div>
        </form>
      </Block>

      <Block title="TVDB key" tag="Optional" save={tv} lead="Finds more TV releases. Skip it now if you like; it is also on the Indexers page.">
        <form className="h-form" onSubmit={(e) => { e.preventDefault(); tv.run(true, 'Key works'); }}>
          <FormRow label="How to get it"><Steps steps={tvdbSteps} /></FormRow>
          <FormRow label="TVDB key" id="h-tvdb"><Input id="h-tvdb" type="password" value={tvKey} onChange={setTvKey} className="max-w-[420px]" /></FormRow>
          <FormRow label="PIN" id="h-pin" hint="Only for subscriber keys."><Input id="h-pin" value={pin} onChange={setPin} inputMode="numeric" className="max-w-[160px]" hasHint /></FormRow>
          <div className="foot">
            <Button type="submit" disabled={tv.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tv.s} />
          </div>
        </form>
      </Block>

      <div className="flex flex-col gap-3 border-t border-[var(--h-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" aria-live="polite" className="text-[var(--h-text-muted)]">
          {ready ? 'Everything needed is connected.' : `Still needed: ${missing.join(', ')}.`}
        </p>
        <Button kind="primary" disabled={!ready} onClick={() => go('status')}>Next: Try it and install</Button>
      </div>
    </main>
  );
}
