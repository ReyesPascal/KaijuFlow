// PROTOTYPE, throwaway. Direction G: Indexers. One row per indexer in the shared table, with E's usage meters;
// Title lookups on the same page; the indexer proxy under a closed "Advanced".
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Meter } from '@base-ui/react/meter';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight, Plus } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, FormActions, FormRow, Input, Modal, Row, SaveResult, Section, StateLine, Table, TextField, Toggle, card, useFakeSave, type Tone } from './ui';
import type { Intent } from './index';
import { PresetPicker, Steps } from './parts';

const healthTone: Record<Indexer['health'], Tone> = { ok: 'ok', failing: 'danger', off: 'off', checking: 'checking' };

function Usage({ label, used, limit }: { label: string; used?: number; limit?: number }) {
  if (used === undefined) return null;
  if (!limit) return <p className="text-[13px] text-[var(--g-text-muted)]">{label}: {used}, no daily limit reported</p>;
  const pct = used / limit;
  return (
    <Meter.Root value={used} max={limit} className="flex flex-col gap-1.5" aria-valuetext={`${used} of ${limit}`}>
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <Meter.Label className="text-[var(--g-text-muted)]">{label}</Meter.Label>
        <span className="tabular-nums"><strong className="font-semibold">{used}</strong> <span className="text-[var(--g-text-muted)]">of {limit}</span></span>
      </div>
      <Meter.Track className="h-1.5 overflow-hidden rounded-full bg-[var(--g-sunken)]">
        <Meter.Indicator className={clsx('h-full rounded-full', pct > 0.8 ? 'bg-[var(--g-warn)]' : 'bg-[var(--g-accent-text)]')} />
      </Meter.Track>
    </Meter.Root>
  );
}

/** One indexer = one row of the shared table: name / state, message and usage / last check / switch and action. */
function IndexerRow({ ix, state, onEdit }: { ix: Indexer; state: ViewState; onEdit: (ix: Indexer, from: HTMLElement) => void }) {
  const [on, setOn] = useState(ix.enabled);
  const failing = ix.health === 'failing' && on;
  const tone: Tone = !on ? 'off' : healthTone[ix.health];
  const words = !on ? 'Switched off' : ix.health === 'failing' ? 'Failing' : ix.health === 'ok' && ix.message !== 'Answering' ? 'Answering, slow' : ix.message;
  const detail = !on ? 'Kaiju Search skips it.' : failing ? `${ix.message}. Paste a new API key from your ${ix.name} profile.`
    : ix.message.includes('slow') ? ix.message.replace('Answering, ', 'Takes ') : undefined;
  const usage = on && !failing && (ix.downloadsToday !== undefined || ix.searchesToday !== undefined);
  return (
    <Row
      label={<span className={clsx(!on && 'text-[var(--g-text-muted)]')}>{ix.name}</span>}
      sub={<>{new URL(ix.url).hostname}<br />Asked by {ix.idSearch.join(', ')}{ix.viaProxy && <>, through the proxy</>}</>}
      bad={failing}
      detail={detail}
      meta={on ? ix.lastCheck : undefined}
      metaLabel="Checked"
      action={
        <>
          <Toggle checked={on} onChange={setOn} label={`Use ${ix.name}`} />
          {failing
            ? <Button kind="primary" onClick={(e) => onEdit(ix, e.currentTarget)}>Update API key</Button>
            : <Button onClick={(e) => onEdit(ix, e.currentTarget)} disabled={state === 'loading'}>Edit<span className="sr-only"> {ix.name}</span></Button>}
        </>
      }
    >
      <StateLine tone={tone}>{words}</StateLine>
      {usage && (
        <div className="mt-2 grid max-w-[360px] gap-3">
          <Usage label="Downloads today" used={ix.downloadsToday} limit={ix.downloadsLimit} />
          <Usage label="Searches today" used={ix.searchesToday} limit={ix.searchesLimit} />
        </div>
      )}
      {on && !failing && ix.downloadsToday === undefined && <span className="text-[13px] text-[var(--g-text-muted)]">Usage not reported by this indexer.</span>}
    </Row>
  );
}

function EditDialog({ ix, state, close }: { ix: Indexer | null; state: ViewState; close: () => void }) {
  const [key, setKey] = useState('');
  const save = useFakeSave();
  const keyRef = useRef<HTMLDivElement>(null);
  return (
    <Modal open={!!ix} onOpenChange={(o) => !o && close()} title={ix ? `Edit ${ix.name}` : ''} description="Save runs a test search before anything changes.">
      {ix && (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save.run(state !== 'error', state === 'error' ? errors.indexerTest : 'Saved. The test search worked.'); }}>
          <TextField label="API address" value={ix.url} onChange={() => {}} />
          <div ref={keyRef}><TextField label="API key" value={key} onChange={setKey} type="password" autoFocus hint={`On ${new URL(ix.url).hostname.replace('api.', '')}, under your profile.`} /></div>
          <div className="flex flex-wrap items-center gap-3">
            <Button kind="primary" type="submit" disabled={save.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={save.s} busyText="Running a test search…" />
          </div>
        </form>
      )}
    </Modal>
  );
}

function AddDialog({ open, setOpen, state, returnTo }: { open: boolean; setOpen: (o: boolean) => void; state: ViewState; returnTo: React.RefObject<HTMLButtonElement | null> }) {
  const [pick, setPick] = useState<Preset | 'manual' | null>(null);
  const [key, setKey] = useState(''); const [name, setName] = useState(''); const [url, setUrl] = useState('');
  const save = useFakeSave();
  const reset = (o: boolean) => { setOpen(o); if (!o) { setPick(null); setKey(''); } };
  const label = pick && pick !== 'manual' ? pick.name : name || 'the indexer';
  return (
    <Modal open={open} onOpenChange={reset} returnTo={returnTo} wide title={pick === null ? 'Add indexer' : pick === 'manual' ? 'Enter an indexer manually' : `Add ${pick.name}`}
      description={pick === null ? 'Pick yours from the list.' : 'Save runs a test search first.'}>
      {pick === null ? (
        <PresetPicker autoFocus slashFocus={false} onPick={setPick} onManual={() => setPick('manual')} />
      ) : (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save.run(state !== 'error', state === 'error' ? errors.indexerTest : `${label} is added. The test search worked.`); }}>
          {pick === 'manual' ? (
            <>
              <TextField label="Name" value={name} onChange={setName} autoFocus />
              <TextField label="API address" value={url} onChange={setUrl} placeholder="https://indexer.example/api" hint="Newznab address, usually ending in /api." />
            </>
          ) : (
            <p className="text-[13px] text-[var(--g-text-muted)]">Address: {pick.url}</p>
          )}
          <TextField label="API key" value={key} onChange={setKey} type="password" autoFocus={pick !== 'manual'}
            hint={pick !== 'manual' ? <>Find it on <a className="font-medium text-[var(--g-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : undefined} />
          <div className="flex flex-wrap items-center gap-3">
            <Button kind="primary" type="submit" disabled={save.s.phase === 'busy'}>Add and test</Button>
            <Button kind="quiet" onClick={() => setPick(null)}>Back to the list</Button>
          </div>
          <SaveResult s={save.s} busyText="Running a test search…" />
        </form>
      )}
    </Modal>
  );
}

function LookupDialog({ which, state, close }: { which: 'tmdb' | 'tvdb' | null; state: ViewState; close: () => void }) {
  const [key, setKey] = useState(''); const [pin, setPin] = useState('');
  const save = useFakeSave();
  return (
    <Modal open={!!which} onOpenChange={(o) => !o && close()} wide title={which === 'tmdb' ? 'TMDB key' : 'TVDB key (optional)'}
      description={which === 'tmdb' ? 'Needed. Turns a title into the IDs indexers search by.' : 'Finds more TV releases. Free for personal use if TVDB approves it.'}>
      {which && (
        <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); const bad = state === 'error' && which === 'tmdb'; save.run(!bad, bad ? errors.tmdb : 'Key works'); }}>
          <Steps steps={which === 'tmdb' ? tmdbSteps : tvdbSteps} />
          <TextField label={which === 'tmdb' ? 'API Read Access Token' : 'TVDB key'} value={key} onChange={setKey} type="password" />
          {which === 'tvdb' && <TextField label="PIN (subscriber keys only)" value={pin} onChange={setPin} inputMode="numeric" className="max-w-[220px]" />}
          <div className="flex flex-wrap items-center gap-3">
            <Button kind="primary" type="submit" disabled={save.s.phase === 'busy'}>Save and test</Button>
            <SaveResult s={save.s} />
          </div>
        </form>
      )}
    </Modal>
  );
}

export function IndexersPage({ state, intent, done }: { state: ViewState; intent: Intent | null; done: () => void }) {
  const [adding, setAdding] = useState(false);
  const addBtn = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<Indexer | null>(null);
  const [lookup, setLookup] = useState<'tmdb' | 'tvdb' | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const proxyRef = useRef<HTMLDivElement>(null);
  const [proxy, setProxy] = useState('socks5://10.0.0.2:1080');
  const proxySave = useFakeSave();
  const list = state === 'empty' ? [] : fixtureIndexers;
  const loading = state === 'loading';
  const on = list.filter((i) => i.enabled);
  const summary = state === 'empty' ? 'None yet'
    : loading ? 'Checking each indexer…'
    : `${on.filter((i) => i.health === 'ok').length} answering, ${on.filter((i) => i.health === 'failing').length} failing, ${list.length - on.length} off`;

  // A search result landed here: open what it named.
  useEffect(() => {
    if (!intent) return;
    if (intent.kind === 'edit') setEditing(list.find((i) => i.id === intent.id) ?? null);
    else if (intent.kind === 'add') setAdding(true);
    else if (intent.kind === 'lookup') setLookup(intent.which);
    else if (intent.kind === 'proxy') {
      setAdvanced(true);
      setTimeout(() => { proxyRef.current?.scrollIntoView({ block: 'center' }); proxyRef.current?.querySelector('input')?.focus(); }, 50);
    }
    done();
  }, [intent, done, list]);

  return (
    <main className="flex flex-col gap-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="g-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Indexers</h1>
          <p className="mt-1 text-[var(--g-text-muted)]">{summary}</p>
        </div>
        <Button ref={addBtn} kind={list.some((i) => i.health === 'failing') ? 'secondary' : 'primary'} onClick={() => setAdding(true)}>
          <Plus aria-hidden size={16} strokeWidth={2.5} />Add indexer
        </Button>
      </div>

      {list.length === 0 && !loading ? (
        <div className={card}>
          <div className="flex flex-col items-start gap-3 px-5 py-6">
            <h2 className="g-display text-[20px] font-bold">No indexers yet</h2>
            <p className="max-w-[60ch] text-[var(--g-text-muted)]">An indexer is where KaijuFlow finds releases. Pick yours from the list and paste its API key; KaijuFlow runs a test search before adding it.</p>
            <Button kind="primary" onClick={() => setAdding(true)}>Add your first indexer</Button>
          </div>
        </div>
      ) : (
        <Table head={['Indexer', 'State and use today', 'Last check', 'On']} label="Indexers">
          {loading
            ? fixtureIndexers.map((ix) => (
                <Row key={ix.id} label={ix.name} sub={new URL(ix.url).hostname}><StateLine tone="checking">Checking…</StateLine></Row>
              ))
            : [...list].sort((a, b) => Number(b.health === 'failing') - Number(a.health === 'failing') || Number(b.enabled) - Number(a.enabled))
                .map((ix) => <IndexerRow key={ix.id} ix={ix} state={state} onEdit={(i) => setEditing(i)} />)}
        </Table>
      )}

      <Section title="Title lookups" aside={<span className="text-[13px] text-[var(--g-text-muted)]">Turn a title into the IDs indexers search by</span>}>
        <Table label="Title lookups">
          {[
            { k: 'tmdb' as const, name: 'TMDB', need: 'Needed',
              tone: (state === 'empty' ? 'off' : state === 'error' ? 'danger' : loading ? 'checking' : 'ok') as Tone,
              text: state === 'empty' ? 'No key yet' : state === 'error' ? 'Key not valid' : loading ? 'Checking…' : titleLookups.tmdb.message,
              detail: state === 'error' ? errors.tmdb : undefined,
              action: state === 'empty' ? 'Add key' : 'Change key' },
            { k: 'tvdb' as const, name: 'TVDB', need: 'Optional', tone: 'off' as Tone, text: 'Not set', detail: 'Optional: finds more TV releases.', action: 'Set up TVDB' },
          ].map((r) => (
            <Row key={r.k} label={r.name} sub={r.need} bad={r.tone === 'danger'} detail={r.detail}
              action={<Button onClick={() => setLookup(r.k)}>{r.action}</Button>}>
              <StateLine tone={r.tone}>{r.text}</StateLine>
            </Row>
          ))}
        </Table>
      </Section>

      <Collapsible.Root open={advanced} onOpenChange={setAdvanced} className="flex flex-col gap-3">
        <Collapsible.Trigger className="group flex min-h-11 items-center gap-2 self-start rounded-[var(--g-radius-sm)] pr-2 text-[15px] font-semibold">
          <ChevronRight aria-hidden size={18} className="transition-transform duration-200 group-data-[panel-open]:rotate-90" />
          Advanced
          <span className="font-normal text-[var(--g-text-muted)]">Indexer proxy</span>
        </Collapsible.Trigger>
        <Collapsible.Panel>
          <form onSubmit={(e) => { e.preventDefault(); proxySave.run(true, 'Saved. The proxy answers.'); }}>
            <Table label="Indexer proxy">
              <FormRow id="g-proxy" label="Proxy address" hint="For an indexer that blocks your address. Used by Digital Carnage Usenet Indexer Community Edition.">
                <div ref={proxyRef}><Input id="g-proxy" value={proxy} onChange={setProxy} describedBy="g-proxy-hint" /></div>
              </FormRow>
              <FormActions><Button kind="primary" type="submit">Save and test</Button><SaveResult s={proxySave.s} /></FormActions>
            </Table>
          </form>
        </Collapsible.Panel>
      </Collapsible.Root>

      <AddDialog open={adding} setOpen={setAdding} state={state} returnTo={addBtn} />
      <EditDialog ix={editing} state={state} close={() => setEditing(null)} />
      <LookupDialog which={lookup} state={state} close={() => setLookup(null)} />
    </main>
  );
}
