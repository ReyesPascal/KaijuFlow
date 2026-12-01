// PROTOTYPE, throwaway. Variant I: setup step 2 of 3, "Connect". Main: the four parts in order, each tested on Save.
// Rail: where you are in setup and what is still needed, with Next, level with the first part (sticky on desktop).
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import type { Preset, Screen, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, Head, PageHead, SaveResult, StateLine, TextField, Toggle, card, grid2, rowBase, useFakeSave, wrap } from './ui';
import { PresetPicker, Steps } from './parts';


function Stepper() {
  const steps = [
    { n: 1, name: 'Create login', state: 'Done', icon: Check },
    { n: 2, name: 'Connect', state: 'You are here', icon: null },
    { n: 3, name: 'Try it and install', state: 'Locked until Connect works', icon: Lock },
  ];
  return (
    <ol className="divide-y divide-[var(--i-border)]" aria-label="Setup steps">
      {steps.map((s) => {
        const now = s.n === 2;
        return (
          <li key={s.n} aria-current={now ? 'step' : undefined} className={clsx(rowBase, 'flex items-start gap-3', now && 'bg-[var(--i-accent-soft)]')}>
            <span className={clsx('i-display flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
              now ? 'bg-[var(--i-accent)] text-[var(--i-on-accent)]' : 'border border-[var(--i-border-strong)] text-[var(--i-text-muted)]')}>
              {s.icon ? <s.icon aria-hidden size={14} strokeWidth={2.75} /> : s.n}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className={clsx('font-semibold', s.n === 3 && 'text-[var(--i-text-muted)]')}>{s.n}. {s.name}</span>
              <span className="text-[13px] text-[var(--i-text-muted)]">{s.state}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Block({ n, title, optional, done, children, lead, id }: { n: number; title: string; optional?: boolean; done?: boolean; lead: string; children: React.ReactNode; id?: string }) {
  return (
    <section aria-labelledby={`i-blk-${n}`} className="min-w-0" id={id}>
      <Head id={`i-blk-${n}`} title={`${n}. ${title}`}
        aside={done ? <StateLine tone="ok" className="text-[13px]">Done</StateLine> : optional ? 'Optional' : 'Not done yet'} />
      <div className={clsx(card, 'flex flex-col gap-5 p-5')}>
        <p className="max-w-[64ch] text-[var(--i-text-muted)]">{lead}</p>
        {children}
      </div>
    </section>
  );
}

export function ConnectPage({ state, go, intent, done }: { state: ViewState; go: (s: Screen) => void; intent: string | null; done: () => void }) {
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
    if (intent !== 'provider') return;
    done();
    setTimeout(() => (document.querySelector('#i-provider input') as HTMLInputElement | null)?.focus(), 30);
  }, [intent, done]);

  const passed = (s: ReturnType<typeof useFakeSave>['s']) => s.phase === 'done' && s.ok;
  const ready = passed(prov.s) && passed(tmdb.s) && passed(ix.s);
  const missing = [!passed(prov.s) && 'Usenet provider', !passed(tmdb.s) && 'TMDB key', !passed(ix.s) && 'first indexer'].filter(Boolean) as string[];

  if (state === 'loading') {
    return (
      <main className={clsx(wrap, 'py-10')}>
        <PageHead title="Connect KaijuFlow" sub="Setup, step 2 of 3" />
        <div className={grid2}>
          <div role="status" className={clsx(card, rowBase)}><StateLine tone="checking">Loading what you saved so far…</StateLine></div>
          <aside aria-label="Setup progress"><Head id="i-setup-h" title="Setup" /><div className={clsx(card, 'overflow-hidden')}><Stepper /></div></aside>
        </div>
      </main>
    );
  }

  const ixLabel = pick && pick !== 'manual' ? pick.name : ixName || 'the indexer';
  return (
    <main className={clsx(wrap, 'py-10')}>
      <PageHead title="Connect KaijuFlow" sub="Setup, step 2 of 3. Three things KaijuFlow needs, and one that helps. Each is tested when you save; what passed stays saved." />
      <div className={clsx(grid2, 'lg:items-start')}>
      <div className="flex min-w-0 flex-col gap-10">

      <Block n={1} id="i-provider" title="Usenet provider" done={passed(prov.s)} lead="Where the releases are downloaded from. You find these details in your provider's welcome email or account page.">
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); prov.run(state !== 'error', state === 'error' ? errors.provider : provider.message); }}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
            <TextField label="Server address" value={f.host} onChange={set('host')} placeholder="news.yourprovider.com" />
            <TextField label="Port" value={f.port} onChange={set('port')} inputMode="numeric" mono />
          </div>
          <div className="flex items-center justify-between gap-4 rounded-[var(--i-radius-sm)] bg-[var(--i-raised)] px-3.5 py-2.5">
            <span className="flex flex-col"><span className="text-[13px] font-semibold">Encrypted connection (TLS)</span><span className="text-[13px] text-[var(--i-text-muted)]">Keep on. Port 563 is the usual one with TLS.</span></span>
            <Toggle checked={f.tls} onChange={set('tls')} label="Encrypted connection (TLS)" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Username" value={f.username} onChange={set('username')} />
            <TextField label="Password" value={f.password} onChange={set('password')} type="password" />
          </div>
          <TextField label="Connections" value={f.connections} onChange={set('connections')} inputMode="numeric" mono className="max-w-[360px]" hint="How many your plan allows. KaijuFlow uses a share of them." />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={prov.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={prov.s} busyText="Logging in to your provider…" />
          </div>
        </form>
      </Block>

      <Block n={2} title="TMDB key" done={passed(tmdb.s)} lead="Free. Turns a title into the IDs indexers search by. Takes about two minutes.">
        <Steps steps={tmdbSteps} />
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); tmdb.run(state !== 'error', state === 'error' ? errors.tmdb : 'Key works'); }}>
          <TextField label="API Read Access Token" value={tmdbKey} onChange={setTmdbKey} type="password" hint="The long one that starts with eyJ, not the short API key." />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={tmdb.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tmdb.s} />
          </div>
        </form>
      </Block>

      <Block n={3} title="First indexer" done={passed(ix.s)} lead="Where KaijuFlow finds releases. Add one now; more later on the Indexers page.">
        {pick === null ? (
          <PresetPicker onPick={setPick} onManual={() => setPick('manual')} />
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); ix.run(state !== 'error', state === 'error' ? errors.indexerTest : `${ixLabel} is added. The test search worked.`); }}>
            <div className="flex flex-wrap items-baseline justify-between gap-3 rounded-[var(--i-radius-sm)] bg-[var(--i-raised)] px-3.5 py-2.5">
              <span><span className="font-semibold">{pick === 'manual' ? 'Entered manually' : pick.name}</span>{pick !== 'manual' && <span className="text-[13px] text-[var(--i-text-muted)]"> {pick.url}</span>}</span>
              <Button kind="quiet" className="min-h-6 px-0" onClick={() => { setPick(null); setIxKey(''); }}>Choose another</Button>
            </div>
            {pick === 'manual' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Name" value={ixName} onChange={setIxName} autoFocus />
                <TextField label="API address" value={ixUrl} onChange={setIxUrl} placeholder="https://indexer.example/api" />
              </div>
            )}
            <TextField label="API key" value={ixKey} onChange={setIxKey} type="password" autoFocus={pick !== 'manual'}
              hint={pick !== 'manual' ? <>On <a className="font-medium text-[var(--i-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : 'On the indexer’s profile or API page.'} />
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={ix.s.phase === 'busy'}>Add and run a test search</Button>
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

      </div>

      <aside aria-label="Setup progress" className="flex flex-col gap-10 lg:sticky lg:top-6">
        <section aria-labelledby="i-setup-h">
          <Head id="i-setup-h" title="Setup" />
          <div className={clsx(card, 'overflow-hidden')}><Stepper /></div>
        </section>
        <section aria-labelledby="i-need-h">
          <Head id="i-need-h" title="This step" aside={ready ? 'Ready' : `${missing.length} to go`} />
          <div className={clsx(card, 'overflow-hidden')}>
            <ul className="divide-y divide-[var(--i-border)]">
              {[
                { k: 'Usenet provider', ok: passed(prov.s), bad: prov.s.phase === 'done' && !prov.s.ok },
                { k: 'TMDB key', ok: passed(tmdb.s), bad: tmdb.s.phase === 'done' && !tmdb.s.ok },
                { k: 'First indexer', ok: passed(ix.s), bad: ix.s.phase === 'done' && !ix.s.ok },
                { k: 'TVDB key', ok: passed(tv.s), bad: false, optional: true },
              ].map((r) => (
                <li key={r.k} className={clsx('flex min-h-12 items-center justify-between gap-4 px-5 py-3')}>
                  <span className="font-semibold">{r.k}</span>
                  <StateLine tone={r.ok ? 'ok' : r.bad ? 'danger' : 'off'} className="text-[13px]">
                    {r.ok ? 'Passed' : r.bad ? 'Test failed' : r.optional ? 'Optional' : 'Needed'}
                  </StateLine>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 border-t border-[var(--i-border)] px-5 py-4">
              <p role="status" aria-live="polite" className="text-[13px] text-[var(--i-text-muted)]">
                {ready ? 'Everything needed is connected.' : `Next opens when these pass: ${missing.join(', ')}.`}
              </p>
              <Button kind="primary" disabled={!ready} onClick={() => go('status')} className="self-start">Next: Try it and install</Button>
            </div>
          </div>
        </section>
      </aside>
      </div>
    </main>
  );
}
