// PROTOTYPE, throwaway. Direction E: setup step 2 of 3, "Connect". Blocks in order, each tested on Save.
import { useState } from 'react';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import type { Preset, Screen, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, SaveResult, StateLine, TextField, Toggle, card, useFakeSave } from './ui';
import { PresetPicker, Steps } from './parts';

const wrap = 'mx-auto max-w-[880px] px-4 sm:px-5';

function Stepper() {
  const steps = [
    { n: 1, name: 'Create login', state: 'Done', icon: Check },
    { n: 2, name: 'Connect', state: 'Now', icon: null },
    { n: 3, name: 'Try it and install', state: 'Locked until Connect works', icon: Lock },
  ];
  return (
    <ol className="grid gap-2 sm:grid-cols-3 sm:gap-0" aria-label="Setup steps">
      {steps.map((s) => {
        const now = s.state === 'Now';
        return (
          <li key={s.n} aria-current={now ? 'step' : undefined}
            className={clsx('flex items-start gap-3 border-l-[3px] py-1 pl-3 sm:border-l-0 sm:border-t-[3px] sm:pl-0 sm:pr-4 sm:pt-3',
              now ? 'border-[var(--e-accent)]' : 'border-[var(--e-border)]')}>
            <span className={clsx('e-display flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
              now ? 'bg-[var(--e-accent)] text-[var(--e-on-accent)]' : 'border border-[var(--e-border-strong)] text-[var(--e-text-muted)]')}>
              {s.icon ? <s.icon aria-hidden size={14} strokeWidth={2.75} /> : s.n}
            </span>
            <span className="flex flex-col">
              <span className={clsx('font-semibold', !now && s.state !== 'Done' && 'text-[var(--e-text-muted)]')}>{s.name}</span>
              <span className="text-[13px] text-[var(--e-text-muted)]">{s.state}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Block({ n, title, optional, done, children, lead }: { n: number; title: string; optional?: boolean; done?: boolean; lead: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`e-blk-${n}`} className={clsx(card, 'flex flex-col gap-5 p-5 sm:p-7')}>
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id={`e-blk-${n}`} className="e-display text-[22px] font-bold leading-tight">{title}</h2>
          {optional && <span className="rounded-full border border-[var(--e-border-strong)] px-2 text-[13px] text-[var(--e-text-muted)]">Optional</span>}
          {done && <StateLine tone="ok" className="text-[13px]">Done</StateLine>}
        </div>
        <p className="max-w-[64ch] text-[var(--e-text-muted)]">{lead}</p>
      </header>
      {children}
    </section>
  );
}

export function ConnectPage({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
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


  const passed = (s: ReturnType<typeof useFakeSave>['s']) => s.phase === 'done' && s.ok;
  const ready = passed(prov.s) && passed(tmdb.s) && passed(ix.s);
  const missing = [!passed(prov.s) && 'Usenet provider', !passed(tmdb.s) && 'TMDB key', !passed(ix.s) && 'first indexer'].filter(Boolean) as string[];

  if (state === 'loading') {
    return (
      <main className={clsx(wrap, 'flex flex-col gap-8 py-10')}>
        <h1 className="e-display text-[34px] font-bold leading-tight">Connect KaijuFlow</h1>
        <Stepper />
        <div role="status" className={clsx(card, 'p-7')}><StateLine tone="checking">Loading what you saved so far…</StateLine></div>
      </main>
    );
  }

  const ixLabel = pick && pick !== 'manual' ? pick.name : ixName || 'the indexer';
  return (
    <main className={clsx(wrap, 'flex flex-col gap-8 py-10')}>
      <div className="flex flex-col gap-2">
        <h1 className="e-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Connect KaijuFlow</h1>
        <p className="max-w-[64ch] text-[var(--e-text-muted)]">Three things it needs to find and play releases, and one that helps. Each one is tested when you save. You can leave and come back; what passed stays saved.</p>
      </div>
      <Stepper />

      <Block n={1} title="Usenet provider" done={passed(prov.s)} lead="Where the releases are downloaded from. You find these details in your provider's welcome email or account page.">
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); prov.run(state !== 'error', state === 'error' ? errors.provider : provider.message); }}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
            <TextField label="Server address" value={f.host} onChange={set('host')} placeholder="news.yourprovider.com" />
            <TextField label="Port" value={f.port} onChange={set('port')} inputMode="numeric" mono />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-[var(--e-radius-sm)] bg-[var(--e-raised)] px-3.5 py-2.5">
            <span className="flex flex-col"><span className="text-[13px] font-semibold">Encrypted connection (TLS)</span><span className="text-[13px] text-[var(--e-text-muted)]">Keep on. Port 563 is the usual one with TLS.</span></span>
            <Toggle checked={f.tls} onChange={set('tls')} label="Encrypted connection (TLS)" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Username" value={f.username} onChange={set('username')} />
            <TextField label="Password" value={f.password} onChange={set('password')} type="password" />
          </div>
          <TextField label="Connections" value={f.connections} onChange={set('connections')} inputMode="numeric" mono className="max-w-[360px]" hint="How many your plan allows. KaijuFlow uses a share of them." />
          <div className="flex flex-wrap items-center gap-3">
            <Button kind="primary" type="submit" disabled={prov.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={prov.s} busyText="Logging in to your provider…" />
          </div>
        </form>
      </Block>

      <Block n={2} title="TMDB key" done={passed(tmdb.s)} lead="Free. Turns a title into the IDs indexers search by. Takes about two minutes.">
        <Steps steps={tmdbSteps} />
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); tmdb.run(state !== 'error', state === 'error' ? errors.tmdb : 'Key works'); }}>
          <TextField label="API Read Access Token" value={tmdbKey} onChange={setTmdbKey} type="password" hint="The long one that starts with eyJ, not the short API key." />
          <div className="flex flex-wrap items-center gap-3">
            <Button kind="primary" type="submit" disabled={tmdb.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tmdb.s} />
          </div>
        </form>
      </Block>

      <Block n={3} title="First indexer" done={passed(ix.s)} lead="Where KaijuFlow finds releases. Add one now; more later on the Indexers page.">
        {pick === null ? (
          <PresetPicker onPick={setPick} onManual={() => setPick('manual')} />
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); ix.run(state !== 'error', state === 'error' ? errors.indexerTest : `${ixLabel} is added. The test search worked.`); }}>
            <div className="flex flex-wrap items-baseline justify-between gap-3 rounded-[var(--e-radius-sm)] bg-[var(--e-raised)] px-3.5 py-2.5">
              <span><span className="font-semibold">{pick === 'manual' ? 'Entered manually' : pick.name}</span>{pick !== 'manual' && <span className="text-[13px] text-[var(--e-text-muted)]"> {pick.url}</span>}</span>
              <Button kind="quiet" className="min-h-6 px-0" onClick={() => { setPick(null); setIxKey(''); }}>Choose another</Button>
            </div>
            {pick === 'manual' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Name" value={ixName} onChange={setIxName} autoFocus />
                <TextField label="API address" value={ixUrl} onChange={setIxUrl} placeholder="https://indexer.example/api" />
              </div>
            )}
            <TextField label="API key" value={ixKey} onChange={setIxKey} type="password" autoFocus={pick !== 'manual'}
              hint={pick !== 'manual' ? <>On <a className="font-medium text-[var(--e-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : 'On the indexer’s profile or API page.'} />
            <div className="flex flex-wrap items-center gap-3">
              <Button kind="primary" type="submit" disabled={ix.s.phase === 'busy'}>Add and run a test search</Button>
              <SaveResult s={ix.s} busyText="Running a test search…" />
            </div>
          </form>
        )}
      </Block>

      <Block n={4} title="TVDB key" optional done={passed(tv.s)} lead="Finds more TV releases. Skip it now if you like; it is also on the Indexers page.">
        <Steps steps={tvdbSteps} />
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); tv.run(true, 'Key works'); }}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
            <TextField label="TVDB key" value={tvKey} onChange={setTvKey} type="password" />
            <TextField label="PIN (subscriber keys only)" value={pin} onChange={setPin} inputMode="numeric" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={tv.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tv.s} />
          </div>
        </form>
      </Block>

      <div className="flex flex-col gap-3 border-t border-[var(--e-border)] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" aria-live="polite" className="text-[var(--e-text-muted)]">
          {ready ? 'Everything needed is connected.' : `Still needed: ${missing.join(', ')}.`}
        </p>
        <Button kind="primary" disabled={!ready} onClick={() => go('status')} aria-describedby={undefined}>Next: Try it and install</Button>
      </div>
    </main>
  );
}
