// PROTOTYPE, throwaway. Variant J: setup step 2 of 3, "Connect". The four blocks are the same card as everywhere else,
// one column on the page's left edge: title and state on top, the form, then the result left and Save right in the footer.
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import type { Preset, Screen, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, Card, SaveResult, StateLine, TextField, Toggle, card, useFakeSave, wrap as pageWrap } from './ui';
import type { Intent } from './index';
import { PresetPicker, Steps } from './parts';

const wrap = pageWrap;
const col = 'w-full max-w-[760px]';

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
              now ? 'border-[var(--j-accent)]' : 'border-[var(--j-border)]')}>
            <span className={clsx('j-display flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
              now ? 'bg-[var(--j-accent)] text-[var(--j-on-accent)]' : 'border border-[var(--j-border-strong)] text-[var(--j-text-muted)]')}>
              {s.icon ? <s.icon aria-hidden size={14} strokeWidth={2.75} /> : s.n}
            </span>
            <span className="flex flex-col">
              <span className={clsx('font-semibold', !now && s.state !== 'Done' && 'text-[var(--j-text-muted)]')}>{s.name}</span>
              <span className="text-[13px] text-[var(--j-text-muted)]">{s.state}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

type Save = ReturnType<typeof useFakeSave>;
function Block({ id, title, optional, save, lead, children, onSubmit, button, busy }: {
  id: string; title: string; optional?: boolean; save: Save; lead: string; children: React.ReactNode;
  onSubmit: () => void; button: string; busy?: string;
}) {
  const s = save.s;
  const state = s.phase === 'busy' ? <StateLine tone="checking">{busy ?? 'Testing…'}</StateLine>
    : s.phase === 'done' && s.ok ? <StateLine tone="ok">Works</StateLine>
    : s.phase === 'done' ? <StateLine tone="danger">Did not pass the test</StateLine>
    : <StateLine tone="off">{optional ? 'Optional, not set' : 'Not set'}</StateLine>;
  return (
    <form id={`j-c-${id}`} tabIndex={-1} className={col} onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <Card as="section" level={2} title={title} tone={s.phase === 'done' && !s.ok ? 'danger' : undefined}
        control={optional && <span className="rounded-full border border-[var(--j-border-strong)] px-2 text-[13px] leading-6 text-[var(--j-text-muted)]">Optional</span>}
        state={state}
        note={<SaveResult s={s} busyText={busy} />}
        action={<Button kind={optional ? 'secondary' : 'primary'} type="submit" disabled={s.phase === 'busy'}>{button}</Button>}>
        <p className="max-w-[64ch] text-[var(--j-text-muted)]">{lead}</p>
        <div className="flex flex-col gap-4 pt-1">{children}</div>
      </Card>
    </form>
  );
}

export function ConnectPage({ state, go, intent }: { state: ViewState; go: (s: Screen) => void; intent: Intent }) {
  useEffect(() => {
    if (!intent) return;
    const el = document.getElementById(`j-c-${intent.at}`);
    el?.scrollIntoView({ block: 'start' }); el?.focus();
  }, [intent]);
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
      <div className={clsx(wrap, 'flex flex-col gap-8 py-10')}>
        <h1 className="j-display text-[34px] font-bold leading-tight">Connect KaijuFlow</h1>
        <div className={col}><Stepper /></div>
        <div role="status" className={clsx(card, col, 'p-5')}><StateLine tone="checking">Loading what you saved so far…</StateLine></div>
      </div>
    );
  }

  const ixLabel = pick && pick !== 'manual' ? pick.name : ixName || 'the indexer';
  return (
    <div className={clsx(wrap, 'flex flex-col gap-8 py-10')}>
      <div className={clsx(col, 'flex flex-col gap-2')}>
        <h1 className="j-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Connect KaijuFlow</h1>
        <p className="max-w-[64ch] text-[var(--j-text-muted)]">Three things it needs to find and play releases, and one that helps. Each one is tested when you save. You can leave and come back; what passed stays saved.</p>
      </div>
      <div className={col}><Stepper /></div>

      <Block id="provider" title="Usenet provider" save={prov} button="Save and test" busy="Logging in to your provider…"
        lead="Where the releases are downloaded from. You find these details in your provider's welcome email or account page."
        onSubmit={() => prov.run(state !== 'error', state === 'error' ? errors.provider : provider.message)}>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
          <TextField label="Server address" value={f.host} onChange={set('host')} placeholder="news.yourprovider.com" />
          <TextField label="Port" value={f.port} onChange={set('port')} inputMode="numeric" mono />
        </div>
        <div className="flex items-center justify-between gap-4 rounded-[var(--j-radius-sm)] bg-[var(--j-raised)] px-3.5 py-2.5">
          <span className="flex flex-col"><span className="text-[13px] font-semibold">Encrypted connection (TLS)</span><span className="text-[13px] text-[var(--j-text-muted)]">Keep on. Port 563 is the usual one with TLS.</span></span>
          <Toggle checked={f.tls} onChange={set('tls')} label="Encrypted connection (TLS)" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Username" value={f.username} onChange={set('username')} />
          <TextField label="Password" value={f.password} onChange={set('password')} type="password" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Connections" value={f.connections} onChange={set('connections')} inputMode="numeric" mono hint="How many your plan allows. KaijuFlow uses a share of them." />
        </div>
      </Block>

      <Block id="tmdb" title="TMDB key" save={tmdb} button="Save and test"
        lead="Free. Turns a title into the IDs indexers search by."
        onSubmit={() => tmdb.run(state !== 'error', state === 'error' ? errors.tmdb : 'Key works')}>
        <Steps steps={tmdbSteps} />
        <TextField label="API Read Access Token" value={tmdbKey} onChange={setTmdbKey} type="password" hint="The long one that starts with eyJ, not the short API key." />
      </Block>

      <Block id="indexer" title="First indexer" save={ix} button="Add and run a test search" busy="Running a test search…"
        lead="Where KaijuFlow finds releases. Add one now; more later on the Indexers page."
        onSubmit={() => pick === null ? ix.run(false, 'Pick your indexer from the list first.')
          : ix.run(state !== 'error', state === 'error' ? errors.indexerTest : `${ixLabel} is added. The test search worked.`)}>
        {pick === null ? (
          <PresetPicker onPick={setPick} onManual={() => setPick('manual')} />
        ) : (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-3 rounded-[var(--j-radius-sm)] bg-[var(--j-raised)] px-3.5 py-2.5">
              <span><span className="font-semibold">{pick === 'manual' ? 'Entered manually' : pick.name}</span>{pick !== 'manual' && <span className="text-[13px] text-[var(--j-text-muted)]"> {pick.url}</span>}</span>
              <Button kind="quiet" className="min-h-6 px-0" onClick={() => { setPick(null); setIxKey(''); }}>Choose another</Button>
            </div>
            {pick === 'manual' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Name" value={ixName} onChange={setIxName} autoFocus />
                <TextField label="API address" value={ixUrl} onChange={setIxUrl} placeholder="https://indexer.example/api" />
              </div>
            )}
            <TextField label="API key" value={ixKey} onChange={setIxKey} type="password" autoFocus={pick !== 'manual'}
              hint={pick !== 'manual' ? <>On <a className="font-medium text-[var(--j-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : 'On the indexer’s profile or API page.'} />
          </>
        )}
      </Block>

      <Block id="tvdb" title="TVDB key" optional save={tv} button="Save and test"
        lead="Finds more TV releases. Skip it now if you like; it is also on the Indexers page."
        onSubmit={() => tv.run(tvKey.trim() !== '', tvKey.trim() ? 'Key works' : 'Paste the key first, or skip TVDB.')}>
        <Steps steps={tvdbSteps} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="TVDB key" value={tvKey} onChange={setTvKey} type="password" />
          <TextField label="PIN (subscriber keys only)" value={pin} onChange={setPin} inputMode="numeric" />
        </div>
      </Block>

      <div className={clsx(col, 'flex flex-col gap-3 border-t border-[var(--j-border)] pt-6 sm:flex-row sm:items-center sm:justify-between')}>
        <p role="status" aria-live="polite" className="text-[var(--j-text-muted)]">
          {ready ? 'Everything needed is connected.' : `Still needed: ${missing.join(', ')}.`}
        </p>
        <Button kind="primary" disabled={!ready} onClick={() => go('status')}>Next: Try it and install</Button>
      </div>
    </div>
  );
}
