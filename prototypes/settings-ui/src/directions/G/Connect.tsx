// PROTOTYPE, throwaway. Direction G: setup step 2 of 3, "Connect". E's blocks and wording, laid out like A:
// each block is one box of label-left rows (labels in the 220px column, fields where the state column starts),
// its state in words at the right of its header, and Save where the fields start.
import { useState } from 'react';
import clsx from 'clsx';
import { Check, Lock } from 'lucide-react';
import type { Preset, Screen, ViewState } from '../../shared/types';
import { errors, provider, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, FormActions, FormRow, Input, SaveResult, StateLine, Toggle, card, useFakeSave } from './ui';
import { PresetPicker, Steps } from './parts';

function Stepper({ missing }: { missing: string[] }) {
  const steps = [
    { n: 1, name: 'Create login', state: 'Done', icon: Check },
    { n: 2, name: 'Connect', state: 'Now', icon: null },
    { n: 3, name: 'Try it and install', state: missing.length ? `Locked until ${missing.join(', ')} ${missing.length > 1 ? 'pass' : 'passes'}` : 'Ready', icon: Lock },
  ];
  return (
    <ol className={clsx(card, 'grid overflow-hidden sm:grid-cols-3')} aria-label="Setup steps">
      {steps.map((s, i) => {
        const now = s.state === 'Now';
        return (
          <li key={s.n} aria-current={now ? 'step' : undefined}
            className={clsx('flex items-start gap-3 px-5 py-4', i > 0 && 'border-t border-[var(--g-border)] sm:border-l sm:border-t-0', now && 'shadow-[inset_0_-3px_0_var(--g-accent)]')}>
            <span className={clsx('g-display flex size-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold',
              now ? 'bg-[var(--g-accent)] text-[var(--g-on-accent)]' : s.state === 'Done' ? 'bg-[var(--g-ok)] text-[var(--g-surface)]' : 'border border-[var(--g-border-strong)] text-[var(--g-text-muted)]')}>
              {s.icon ? <s.icon aria-hidden size={14} strokeWidth={2.75} /> : s.n}
            </span>
            <span className="flex flex-col">
              <span className={clsx('font-semibold', !now && s.state !== 'Done' && 'text-[var(--g-text-muted)]')}>{s.name}</span>
              <span className="text-[13px] text-[var(--g-text-muted)]">{s.state}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

type SaveState = ReturnType<typeof useFakeSave>['s'];
function Block({ id, title, optional, s, lead, children }: { id: string; title: string; optional?: boolean; s: SaveState; lead: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className={clsx(card, 'overflow-hidden')}>
      <header className="grid gap-x-6 gap-y-1 border-b border-[var(--g-border)] bg-[var(--g-raised)] px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={id} className="g-display text-[20px] font-bold leading-tight">
            {title}{optional && <span className="ml-2 font-[family-name:var(--g-font)] text-[13px] font-normal text-[var(--g-text-muted)]">Optional</span>}
          </h2>
          <p className="max-w-[72ch] text-[var(--g-text-muted)]">{lead}</p>
        </div>
        <div className="sm:pt-0.5">
          {s.phase === 'done' ? <StateLine tone={s.ok ? 'ok' : 'danger'}>{s.ok ? 'Passed' : 'Did not pass'}</StateLine>
            : <StateLine tone="off">{optional ? 'Not set' : 'To do'}</StateLine>}
        </div>
      </header>
      <div className="divide-y divide-[var(--g-border)]">{children}</div>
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
  const [tmdbKey, setTmdbKey] = useState('');
  const tmdb = useFakeSave(state === 'error' ? { ok: false, text: errors.tmdb } : undefined);
  const [pick, setPick] = useState<Preset | 'manual' | null>(null);
  const [ixKey, setIxKey] = useState(''); const [ixName, setIxName] = useState(''); const [ixUrl, setIxUrl] = useState('');
  const ix = useFakeSave();
  const [tvKey, setTvKey] = useState(''); const [pin, setPin] = useState('');
  const tv = useFakeSave();

  const passed = (s: SaveState) => s.phase === 'done' && !!s.ok;
  const ready = passed(prov.s) && passed(tmdb.s) && passed(ix.s);
  const missing = [!passed(prov.s) && 'the Usenet provider', !passed(tmdb.s) && 'the TMDB key', !passed(ix.s) && 'the first indexer'].filter(Boolean) as string[];
  const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const provBad = prov.s.phase === 'done' && !prov.s.ok;

  const head = (
    <div className="flex flex-col gap-2">
      <h1 className="g-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Connect KaijuFlow</h1>
      <p className="max-w-[72ch] text-[var(--g-text-muted)]">Three things it needs to find and play releases, and one that helps. Each one is tested when you save. You can leave and come back; what passed stays saved.</p>
    </div>
  );

  if (state === 'loading') {
    return (
      <main className="flex flex-col gap-8">
        {head}
        <Stepper missing={['the Usenet provider', 'the TMDB key', 'the first indexer']} />
        <div role="status" className={clsx(card, 'px-5 py-4')}><StateLine tone="checking">Loading what you saved so far…</StateLine></div>
      </main>
    );
  }

  const ixLabel = pick && pick !== 'manual' ? pick.name : ixName || 'the indexer';
  return (
    <main className="flex flex-col gap-8">
      {head}
      <Stepper missing={missing.length ? [andList(missing)] : []} />

      <form onSubmit={(e) => { e.preventDefault(); prov.run(state !== 'error', state === 'error' ? errors.provider : provider.message); }}>
        <Block id="g-b-prov" title="Usenet provider" s={prov.s} lead="Where the releases are downloaded from. You find these details in your provider's welcome email or account page.">
          <FormRow id="g-p-host" label="Server address"><Input id="g-p-host" value={f.host} onChange={set('host')} placeholder="news.yourprovider.com" /></FormRow>
          <FormRow id="g-p-port" label="Port" hint="563 is the usual one with TLS."><Input id="g-p-port" short value={f.port} onChange={set('port')} inputMode="numeric" describedBy="g-p-port-hint" /></FormRow>
          <FormRow label="Encrypted connection" hint="Keep on unless your provider says otherwise.">
            <span className="pt-2"><Toggle checked={f.tls} onChange={set('tls')} label="Encrypted connection (TLS)" /></span>
          </FormRow>
          <FormRow id="g-p-user" label="Username"><Input id="g-p-user" value={f.username} onChange={set('username')} /></FormRow>
          <FormRow id="g-p-pass" label="Password" error={provBad ? errors.provider : undefined}>
            <Input id="g-p-pass" type="password" value={f.password} onChange={set('password')} invalid={provBad} describedBy={provBad ? 'g-p-pass-err' : undefined} />
          </FormRow>
          <FormRow id="g-p-conn" label="Connections" hint="How many your plan allows. KaijuFlow uses a share of them.">
            <Input id="g-p-conn" short value={f.connections} onChange={set('connections')} inputMode="numeric" describedBy="g-p-conn-hint" />
          </FormRow>
          <FormActions>
            <Button kind="primary" type="submit" disabled={prov.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={prov.s} busyText="Logging in to your provider…" />
          </FormActions>
        </Block>
      </form>

      <form onSubmit={(e) => { e.preventDefault(); tmdb.run(state !== 'error', state === 'error' ? errors.tmdb : 'Key works'); }}>
        <Block id="g-b-tmdb" title="TMDB key" s={tmdb.s} lead="Free. Turns a title into the IDs indexers search by. Takes about two minutes.">
          <FormRow label="How to get it"><div className="sm:pt-1.5"><Steps steps={tmdbSteps} /></div></FormRow>
          <FormRow id="g-t-key" label="API Read Access Token" hint="The long one that starts with eyJ, not the short API key.">
            <Input id="g-t-key" type="password" value={tmdbKey} onChange={setTmdbKey} placeholder="eyJ…" describedBy="g-t-key-hint" />
          </FormRow>
          <FormActions>
            <Button kind="primary" type="submit" disabled={tmdb.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tmdb.s} />
          </FormActions>
        </Block>
      </form>

      <form onSubmit={(e) => { e.preventDefault(); ix.run(state !== 'error', state === 'error' ? errors.indexerTest : `${ixLabel} is added. The test search worked.`); }}>
        <Block id="g-b-ix" title="First indexer" s={ix.s} lead="Where KaijuFlow finds releases. Add one now; more later on the Indexers page.">
          {pick === null ? (
            <FormRow label="Find your indexer">
              <div className="max-w-[440px]"><PresetPicker slashFocus={false} onPick={setPick} onManual={() => setPick('manual')} /></div>
            </FormRow>
          ) : (
            <>
              <FormRow label="Indexer">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:pt-2">
                  <span className="font-semibold">{pick === 'manual' ? 'Entered manually' : pick.name}</span>
                  {pick !== 'manual' && <span className="text-[13px] text-[var(--g-text-muted)]">{pick.url}</span>}
                  <Button kind="quiet" onClick={() => { setPick(null); setIxKey(''); }}>Choose another</Button>
                </div>
              </FormRow>
              {pick === 'manual' && (
                <>
                  <FormRow id="g-i-name" label="Name"><Input id="g-i-name" value={ixName} onChange={setIxName} autoFocus /></FormRow>
                  <FormRow id="g-i-url" label="API address" hint="Newznab address, usually ending in /api."><Input id="g-i-url" value={ixUrl} onChange={setIxUrl} placeholder="https://indexer.example/api" describedBy="g-i-url-hint" /></FormRow>
                </>
              )}
              <FormRow id="g-i-key" label="API key"
                hint={pick !== 'manual' ? <>On <a className="font-medium text-[var(--g-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : 'On the indexer’s profile or API page.'}>
                <Input id="g-i-key" type="password" value={ixKey} onChange={setIxKey} autoFocus={pick !== 'manual'} describedBy="g-i-key-hint" />
              </FormRow>
              <FormActions>
                <Button kind="primary" type="submit" disabled={ix.s.phase === 'busy'}>Add and run a test search</Button>
                <SaveResult s={ix.s} busyText="Running a test search…" />
              </FormActions>
            </>
          )}
        </Block>
      </form>

      <form onSubmit={(e) => { e.preventDefault(); tv.run(true, 'Key works'); }}>
        <Block id="g-b-tvdb" title="TVDB key" optional s={tv.s} lead="Finds more TV releases. Skip it now if you like; it is also on the Indexers page.">
          <FormRow label="How to get it"><div className="sm:pt-1.5"><Steps steps={tvdbSteps} /></div></FormRow>
          <FormRow id="g-v-key" label="TVDB key"><Input id="g-v-key" type="password" value={tvKey} onChange={setTvKey} /></FormRow>
          <FormRow id="g-v-pin" label="PIN" hint="Subscriber keys only."><Input id="g-v-pin" short value={pin} onChange={setPin} inputMode="numeric" describedBy="g-v-pin-hint" /></FormRow>
          <FormActions>
            <Button type="submit" disabled={tv.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={tv.s} />
          </FormActions>
        </Block>
      </form>

      <div className="flex flex-col gap-3 border-t border-[var(--g-border)] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" aria-live="polite" className="text-[var(--g-text-muted)]">
          {ready ? 'Everything needed is connected.' : `Still needed: ${andList(missing)}. TVDB can wait.`}
        </p>
        <Button kind="primary" disabled={!ready} onClick={() => go('status')}>Next: Try it and install</Button>
      </div>
    </main>
  );
}
