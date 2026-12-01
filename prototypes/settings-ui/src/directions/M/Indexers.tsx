// PROTOTYPE, throwaway. Direction M/F: Indexers. E's information (health in words, usage meters, what Kaiju Search
// asks by, on/off, the failing one's message and fix) in one aligned table, as in A. Title lookups in the same
// table style; the indexer proxy under a closed "Advanced".
import { useRef, useState } from 'react';
import clsx from 'clsx';
import { Meter } from '@base-ui/react/meter';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight, Plus } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Actions, Button, Field, FormActions, FormRow, Modal, Row, SaveResult, Sec, StateLine, Table, TextField, Toggle, box, focusId, useFakeSave, useIntent, wrap, type Tone } from './ui';
import { PresetPicker, Steps } from './parts';
import type { Intent } from './index';

const healthTone: Record<Indexer['health'], Tone> = { ok: 'ok', failing: 'danger', off: 'off', checking: 'checking' };
const muted = 'text-[13px] text-[var(--m-text-muted)]';
const IX_COLS = '200px minmax(0,1fr) 120px 120px 120px 72px 150px';

function Usage({ label, used, limit }: { label: string; used?: number; limit?: number }) {
  if (used === undefined) return <span className={muted}><span className="md:sr-only">{label}: </span><span aria-hidden className="hidden md:inline">–</span><span className="md:sr-only">not reported</span></span>;
  if (!limit) return <span className={muted}><span className="md:sr-only">{label}: </span>{used}, no limit</span>;
  const pct = used / limit;
  return (
    <Meter.Root value={used} max={limit} className="flex flex-col gap-1.5" aria-valuetext={`${used} of ${limit}`}>
      <span className="flex items-baseline justify-between gap-2 text-[13px] tabular-nums md:justify-start">
        <Meter.Label className="text-[var(--m-text-muted)] md:sr-only">{label}</Meter.Label>
        <span><strong className="font-semibold">{used}</strong> <span className="text-[var(--m-text-muted)]">of {limit}</span></span>
      </span>
      <Meter.Track className="h-1.5 overflow-hidden rounded-full bg-[var(--m-sunken)]">
        <Meter.Indicator className={clsx('h-full rounded-full', pct > 0.8 ? 'bg-[var(--m-warn)]' : 'bg-[var(--m-accent-text)]')} />
      </Meter.Track>
    </Meter.Root>
  );
}

function IndexerRow({ ix, state, onEdit }: { ix: Indexer; state: ViewState; onEdit: (ix: Indexer) => void }) {
  const [on, setOn] = useState(ix.enabled);
  const failing = ix.health === 'failing' && on;
  const tone: Tone = !on ? 'off' : healthTone[ix.health];
  const words = !on ? 'Switched off' : ix.health === 'failing' ? 'Failing' : ix.message;
  const host = new URL(ix.url).hostname.replace(/^api\./, '');
  return (
    <Row id={`m-ix-${ix.id}`} tone={failing ? 'danger' : undefined}>
      <span className="flex min-w-0 flex-col">
        <span className={clsx('font-semibold', !on && 'text-[var(--m-text-muted)]')}>{ix.name}</span>
        <span className={muted}>{host}{ix.viaProxy && ', through the proxy'}</span>
      </span>
      <span className="flex flex-col gap-0.5">
        <StateLine tone={tone}>{words}</StateLine>
        <span className={muted}>{on ? `Checked ${ix.lastCheck}` : 'Kaiju Search skips it'}</span>
      </span>
      <Usage label="Downloads today" used={on && !failing ? ix.downloadsToday : undefined} limit={ix.downloadsLimit} />
      <Usage label="Searches today" used={on && !failing ? ix.searchesToday : undefined} limit={ix.searchesLimit} />
      <span className={muted}><span className="md:sr-only">Kaiju Search asks it by </span>{ix.idSearch.join(', ')}</span>
      <span><Toggle checked={on} onChange={setOn} label={`Use ${ix.name}`} /></span>
      <Actions>
        {failing
          ? <Button id={`m-ix-${ix.id}-btn`} onClick={() => onEdit(ix)}>Update API key</Button>
          : <Button id={`m-ix-${ix.id}-btn`} onClick={() => onEdit(ix)} disabled={state === 'loading'}>Edit<span className="sr-only"> {ix.name}</span></Button>}
      </Actions>
      {failing && <p className="font-semibold text-[var(--m-danger)] md:col-[2/-1]">{ix.message}. Paste a new API key from your {ix.name} profile.</p>}
    </Row>
  );
}

function EditDialog({ ix, state, close }: { ix: Indexer | null; state: ViewState; close: () => void }) {
  const [key, setKey] = useState('');
  const save = useFakeSave();
  const keyRef = useRef<HTMLDivElement>(null);
  return (
    <Modal open={!!ix} returnToId={ix ? `m-ix-${ix.id}-btn` : undefined} onOpenChange={(o) => !o && close()} title={ix ? `Edit ${ix.name}` : ''} description="Save runs a test search before anything changes.">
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
            <p className="text-[13px] text-[var(--m-text-muted)]">Address: {pick.url}</p>
          )}
          <TextField label="API key" value={key} onChange={setKey} type="password" autoFocus={pick !== 'manual'}
            hint={pick !== 'manual' ? <>Find it on <a className="font-medium text-[var(--m-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : undefined} />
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
    <Modal open={!!which} returnToId={which ? `m-${which}-btn` : undefined} onOpenChange={(o) => !o && close()} wide title={which === 'tmdb' ? 'TMDB key' : 'TVDB key (optional)'}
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

export function IndexersPage({ state, intent }: { state: ViewState; intent: Intent | null }) {
  const [adding, setAdding] = useState(false);
  const addBtn = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<Indexer | null>(null);
  const [lookup, setLookup] = useState<'tmdb' | 'tvdb' | null>(null);
  const [adv, setAdv] = useState(false);
  const [proxy, setProxy] = useState('socks5://10.0.0.2:1080');
  const proxySave = useFakeSave();
  const list = state === 'empty' ? [] : fixtureIndexers;
  const loading = state === 'loading';
  const on = list.filter((i) => i.enabled);
  const summary = state === 'empty' ? 'None yet'
    : loading ? 'Checking each indexer…'
    : `${on.filter((i) => i.health === 'ok').length} answering, ${on.filter((i) => i.health === 'failing').length} failing, ${list.length - on.length} off`;

  useIntent(intent, (t) => {
    // Focus the control that opens the dialog first, so closing it returns there (as after a click).
    const openFrom = (btnId: string, openIt: () => void) => { focusId(btnId); setTimeout(openIt, 80); };
    if (t === 'add') openFrom('m-add-btn', () => setAdding(true));
    else if (t === 'tmdb' || t === 'tvdb') openFrom(`m-${t}-btn`, () => setLookup(t));
    else if (t === 'proxy') { setAdv(true); setTimeout(() => focusId('m-proxy-input'), 50); }
    else if (t === 'edit-ng') { const ng = fixtureIndexers.find((i) => i.id === 'ng'); if (ng && state !== 'empty') openFrom('m-ix-ng-btn', () => setEditing(ng)); }
    else focusId(`m-${t}`);
  });

  return (
    <main className={clsx(wrap, 'flex flex-col gap-10 py-10')}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Indexers</h1>
          <p className="mt-1 text-[var(--m-text-muted)]">{summary}</p>
        </div>
        <Button ref={addBtn} id="m-add-btn" kind="primary" onClick={() => setAdding(true)}><Plus aria-hidden size={16} strokeWidth={2.5} />Add indexer</Button>
      </div>

      {list.length === 0 && !loading ? (
        <Table label="Indexers" cols="200px minmax(0,1fr) 200px">
          <Row>
            <span className="font-semibold">No indexers yet</span>
            <span className="text-[var(--m-text-muted)]">An indexer is where KaijuFlow finds releases. Pick yours from the list and paste its API key; KaijuFlow runs a test search before adding it.</span>
            <Actions><Button onClick={() => setAdding(true)}>Add your first indexer</Button></Actions>
          </Row>
        </Table>
      ) : (
        <Table label="Indexers" busy={loading} cols={IX_COLS} head={['Name', 'State', 'Downloads today', 'Searches today', 'Searched by', 'On', '']}>
          {loading
            ? fixtureIndexers.map((ix) => (
                <Row key={ix.id}>
                  <span className="font-semibold">{ix.name}</span>
                  <StateLine tone="checking">Checking…</StateLine>
                  <span aria-hidden className="m-skel mt-2 block h-1.5" /><span aria-hidden className="m-skel mt-2 block h-1.5" /><span /><span /><span />
                </Row>
              ))
            : [...list].sort((a, b) => Number(b.health === 'failing') - Number(a.health === 'failing'))
                .map((ix) => <IndexerRow key={ix.id} ix={ix} state={state} onEdit={setEditing} />)}
        </Table>
      )}

      <Sec title="Title lookups" note="Turn a title into the IDs indexers search by.">
        <Table label="Title lookups" cols="200px minmax(0,1fr) 200px">
          {[
            { k: 'tmdb' as const, name: 'TMDB', need: 'needed',
              tone: (state === 'empty' ? 'off' : state === 'error' ? 'danger' : loading ? 'checking' : 'ok') as Tone,
              text: state === 'empty' ? 'No key yet' : state === 'error' ? errors.tmdb : loading ? 'Checking…' : titleLookups.tmdb.message,
              action: state === 'empty' ? 'Add key' : 'Change key' },
            { k: 'tvdb' as const, name: 'TVDB', need: 'optional', tone: 'off' as Tone, text: titleLookups.tvdb.message, action: 'Set up TVDB' },
          ].map((r) => (
            <Row key={r.k} id={`m-${r.k}`}>
              <span><span className="font-semibold">{r.name}</span> <span className={muted}>({r.need})</span></span>
              <StateLine tone={r.tone}>{r.text}</StateLine>
              <Actions><Button id={`m-${r.k}-btn`} onClick={() => setLookup(r.k)}>{r.action}</Button></Actions>
            </Row>
          ))}
        </Table>
      </Sec>

      <Collapsible.Root open={adv} onOpenChange={setAdv} className="flex flex-col gap-3">
        <Collapsible.Trigger className="group flex min-h-11 items-center gap-2 self-start rounded-[var(--m-radius-sm)] pr-2 font-semibold">
          <ChevronRight aria-hidden size={18} className="transition-transform duration-200 group-data-[panel-open]:rotate-90" />
          Advanced
          <span className="font-normal text-[var(--m-text-muted)]">Indexer proxy</span>
        </Collapsible.Trigger>
        <Collapsible.Panel>
          <form className={clsx(box, 'flex flex-col gap-4 px-5 py-5')} onSubmit={(e) => { e.preventDefault(); proxySave.run(true, 'Saved. The proxy answers.'); }}>
            <FormRow label="What it does"><p className="md:pt-2">Sends searches for some indexers through a proxy, for an indexer that blocks your address.</p></FormRow>
            <Field id="m-proxy-input" label="Proxy address" value={proxy} onChange={setProxy} />
            <FormRow label="Used by"><p className="md:pt-2">Digital Carnage Usenet Indexer Community Edition</p></FormRow>
            <FormActions>
              <Button kind="primary" type="submit" disabled={proxySave.s.phase === 'busy'}>Save and test</Button>
              <SaveResult s={proxySave.s} />
            </FormActions>
          </form>
        </Collapsible.Panel>
      </Collapsible.Root>

      <AddDialog open={adding} setOpen={setAdding} state={state} returnTo={addBtn} />
      <EditDialog ix={editing} state={state} close={() => setEditing(null)} />
      <LookupDialog which={lookup} state={state} close={() => setLookup(null)} />
    </main>
  );
}
