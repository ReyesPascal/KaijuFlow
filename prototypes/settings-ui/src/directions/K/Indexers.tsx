// PROTOTYPE, throwaway. Variant K (from I): Indexers. Main: an aligned table of indexers (name / state / usage / on / action),
// then Title lookups. Rail: Add indexer (the preset search, inline) level with the table, and Advanced level with Title lookups.
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Meter } from '@base-ui/react/meter';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Block, Button, Modal, PageHead, SaveResult, StateLine, TextField, Toggle, grid2, rowBase, useFakeSave, wrap, type Tone } from './ui';
import { PresetPicker, Steps } from './parts';

const healthTone: Record<Indexer['health'], Tone> = { ok: 'ok', failing: 'danger', off: 'off', checking: 'checking' };
const rows = 'divide-y divide-[var(--k-border)]';
/** One column template for the header and every indexer row. */
const ixCols = 'md:grid-cols-[minmax(0,1fr)_120px_148px_68px_32px]';
const ixRow = clsx(rowBase, 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 md:items-start', ixCols);
const lookRow = clsx(rowBase, 'grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[128px_minmax(0,1fr)_auto] sm:items-start');

function Usage({ label, used, limit }: { label: string; used?: number; limit?: number }) {
  if (used === undefined) return null;
  return (
    <Meter.Root value={used} max={limit ?? used} className="flex flex-col gap-1" aria-valuetext={limit ? `${used} of ${limit}` : `${used}, no limit reported`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[13px] leading-tight">
        <Meter.Label className="whitespace-nowrap text-[var(--k-text-muted)]">{label}</Meter.Label>
        <span className="whitespace-nowrap tabular-nums"><strong className="font-semibold">{used}</strong>{limit && <span className="text-[var(--k-text-muted)]"> / {limit.toLocaleString('en-US')}</span>}</span>
      </div>
      {limit && (
        <Meter.Track className="h-1 overflow-hidden rounded-full bg-[var(--k-sunken)]">
          <Meter.Indicator className={clsx('h-full rounded-full', used / limit > 0.8 ? 'bg-[var(--k-warn)]' : 'bg-[var(--k-accent-text)]')} />
        </Meter.Track>
      )}
    </Meter.Root>
  );
}

function IndexerRow({ ix, state, onEdit }: { ix: Indexer; state: ViewState; onEdit: (ix: Indexer) => void }) {
  const [on, setOn] = useState(ix.enabled);
  const loading = state === 'loading';
  const failing = ix.health === 'failing' && on && !loading;
  const tone: Tone = loading ? 'checking' : !on ? 'off' : healthTone[ix.health];
  const words = loading ? 'Checking…' : !on ? 'Off' : ix.health === 'failing' ? 'Failing' : ix.message;
  return (
    <li id={`k-row-${ix.id}`} className={clsx(ixRow, failing && 'bg-[var(--k-danger-soft)]')}>
      <div className="min-w-0">
        <h3 id={`k-ixname-${ix.id}`} tabIndex={-1} className={clsx('font-semibold outline-none', !on && 'text-[var(--k-text-muted)]')}>{ix.name}</h3>
        <p className="text-[13px] text-[var(--k-text-muted)] [overflow-wrap:anywhere]">
          {new URL(ix.url).hostname}{ix.viaProxy && ', through the proxy'}
        </p>
        <p className="text-[13px] text-[var(--k-text-muted)]">Asked by {ix.idSearch.join(', ')}</p>
      </div>
      <div className="col-start-2 row-start-1 justify-self-end md:hidden"><Toggle checked={on} onChange={setOn} label={`Use ${ix.name}`} /></div>
      <div className="col-span-2 flex flex-col gap-0.5 md:col-span-1">
        <StateLine tone={tone}>{words}</StateLine>
        {on && !loading && <span className="text-[13px] text-[var(--k-text-muted)]">{ix.lastCheck}</span>}
        {!on && !loading && <span className="text-[13px] text-[var(--k-text-muted)]">Search skips it</span>}
      </div>
      <div className="col-span-2 flex flex-col gap-2 md:col-span-1">
        {on && !loading && !failing && (ix.downloadsToday !== undefined
          ? <><Usage label="Downloads" used={ix.downloadsToday} limit={ix.downloadsLimit} /><Usage label="Searches" used={ix.searchesToday} limit={ix.searchesLimit} /></>
          : <span className="text-[13px] text-[var(--k-text-muted)]">Not reported</span>)}
        {failing && <span className="text-[13px] text-[var(--k-text-muted)]">Not reported</span>}
        {!on && !loading && <span className="text-[13px] text-[var(--k-text-muted)]">None</span>}
      </div>
      <div className="hidden md:block"><Toggle checked={on} onChange={setOn} label={`Use ${ix.name}`} /></div>
      <div className="col-span-2 md:col-span-1 md:justify-self-end">
        <Button kind="quiet" onClick={() => onEdit(ix)} disabled={loading}>Edit<span className="sr-only"> {ix.name}</span></Button>
      </div>
      {failing && (
        <div className="col-span-2 flex flex-col gap-3 md:col-span-full md:flex-row md:items-center md:justify-between">
          <p className="font-medium text-[var(--k-danger)]">{ix.message}.</p>
          <Button kind="primary" onClick={() => onEdit(ix)} className="self-start md:self-auto">Update API key</Button>
        </div>
      )}
    </li>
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

function KeyDialog({ pick, close, state, back }: { pick: Preset | 'manual' | null; close: () => void; state: ViewState; back: () => void }) {
  const [key, setKey] = useState(''); const [name, setName] = useState(''); const [url, setUrl] = useState('');
  const save = useFakeSave();
  const label = pick && pick !== 'manual' ? pick.name : name || 'the indexer';
  return (
    <Modal open={!!pick} onOpenChange={(o) => { if (!o) { close(); setKey(''); } }} wide
      title={pick === 'manual' ? 'Enter an indexer manually' : pick ? `Add ${pick.name}` : ''} description="Save runs a test search first.">
      {pick && (
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); save.run(state !== 'error', state === 'error' ? errors.indexerTest : `${label} is added. The test search worked.`); }}>
          {pick === 'manual' ? (
            <>
              <TextField label="Name" value={name} onChange={setName} autoFocus />
              <TextField label="API address" value={url} onChange={setUrl} placeholder="https://indexer.example/api" hint="Newznab address, usually ending in /api." />
            </>
          ) : (
            <p className="text-[13px] text-[var(--k-text-muted)]">Address: {pick.url}</p>
          )}
          <TextField label="API key" value={key} onChange={setKey} type="password" autoFocus={pick !== 'manual'}
            hint={pick !== 'manual' ? <>Find it on <a className="font-medium text-[var(--k-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : undefined} />
          <div className="flex flex-wrap items-center gap-3">
            <Button kind="primary" type="submit" disabled={save.s.phase === 'busy'}>Add and test</Button>
            <Button kind="quiet" onClick={back}>Back to the list</Button>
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

export function IndexersPage({ state, intent, done }: { state: ViewState; intent: string | null; done: () => void }) {
  const [pick, setPick] = useState<Preset | 'manual' | null>(null);
  const [editing, setEditing] = useState<Indexer | null>(null);
  const [lookup, setLookup] = useState<'tmdb' | 'tvdb' | null>(null);
  const [adv, setAdv] = useState(false);
  const [proxy, setProxy] = useState('socks5://10.0.0.2:1080');
  const proxySave = useFakeSave();
  const list = state === 'empty' ? [] : fixtureIndexers;
  const loading = state === 'loading';
  const on = list.filter((i) => i.enabled);
  const summary = state === 'empty' ? 'None yet. Add your first one from the list.'
    : loading ? 'Checking each indexer…'
    : `${on.filter((i) => i.health === 'ok').length} answering, ${on.filter((i) => i.health === 'failing').length} failing, ${list.length - on.length} off`;
  const focusSearch = () => setTimeout(() => document.getElementById('k-preset-q')?.focus(), 0);
  const proxyField = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!intent) return;
    done();
    if (intent === 'add') focusSearch();
    else if (intent.startsWith('edit:')) setEditing(fixtureIndexers.find((i) => `edit:${i.id}` === intent) ?? null);
    else if (intent === 'tmdb' || intent === 'tvdb') setLookup(intent);
    else if (intent === 'proxy') { setAdv(true); setTimeout(() => proxyField.current?.querySelector('input')?.focus(), 50); }
    else if (intent.startsWith('row:')) {
      const id = intent.slice(4);
      setTimeout(() => { const h = document.getElementById(`k-ixname-${id}`); h?.scrollIntoView({ block: 'center' }); h?.focus(); }, 30);
    }
  }, [intent, done]);

  const lookups = [
    { k: 'tmdb' as const, name: 'TMDB', need: 'Needed',
      tone: (state === 'empty' ? 'off' : state === 'error' ? 'danger' : loading ? 'checking' : 'ok') as Tone,
      text: state === 'empty' ? 'No key yet' : state === 'error' ? 'Key not valid' : loading ? 'Checking…' : titleLookups.tmdb.message,
      sub: state === 'error' ? 'Copy the long API Read Access Token again.' : 'Needed',
      action: state === 'empty' ? 'Add key' : 'Change key' },
    { k: 'tvdb' as const, name: 'TVDB', need: 'Optional', tone: 'off' as Tone, text: 'Not set',
      sub: 'Optional: finds more TV releases', action: 'Set up TVDB' },
  ];

  return (
    <main className={clsx(wrap, 'flex flex-col gap-6')}>
      <PageHead title="Indexers" sub={summary} />
      <div className={clsx(grid2, 'xl:grid-rows-[auto_auto] xl:gap-y-8')}>
        <Block title="Your indexers" note={!loading && list.length > 0 && 'Failing first'} className="xl:col-start-1 xl:row-start-1">
          <div aria-hidden className={clsx('hidden gap-x-4 border-b border-[var(--k-border)] bg-[var(--k-raised)] px-4 py-2 text-[13px] font-semibold text-[var(--k-text-muted)] md:grid', ixCols)}>
            <span>Indexer</span><span>State</span><span>Used today</span><span>On</span><span />
          </div>
          {list.length === 0 && !loading ? (
            <p className={clsx(rowBase, 'text-[var(--k-text-muted)]')}>No indexers yet. Pick yours under Add indexer; a test search runs before it is added.</p>
          ) : (
            <ul className={rows} aria-label="Indexers" aria-busy={loading}>
              {[...(loading ? fixtureIndexers : list)].sort((a, b) => Number(b.health === 'failing') - Number(a.health === 'failing'))
                .map((ix) => <IndexerRow key={ix.id} ix={ix} state={state} onEdit={setEditing} />)}
            </ul>
          )}
        </Block>

        <Block title="Title lookups" note="Title to the IDs indexers search by" className="xl:col-start-1 xl:row-start-2">
          <ul className={rows}>
            {lookups.map((r) => (
              <li key={r.k} className={lookRow}>
                <span className="font-semibold">{r.name}</span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <StateLine tone={r.tone}>{r.text}</StateLine>
                  <span className="text-[13px] text-[var(--k-text-muted)]">{r.sub}</span>
                </span>
                <Button kind="quiet" onClick={() => setLookup(r.k)} className="justify-self-start sm:justify-self-end">{r.action}</Button>
              </li>
            ))}
          </ul>
        </Block>

        <Block title="Add indexer" note="Pick yours, paste its key" className="xl:col-start-2 xl:row-start-1" boxClass="p-4 [--k-list-h:396px]">
          <PresetPicker onPick={setPick} onManual={() => setPick('manual')} />
        </Block>

        <Block title="Advanced" className="xl:col-start-2 xl:row-start-2">
          <Collapsible.Root open={adv} onOpenChange={setAdv}>
            <Collapsible.Trigger className={clsx(rowBase, 'group flex w-full items-start justify-between gap-4 text-left hover:bg-[var(--k-raised)] focus-visible:-outline-offset-2')}>
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold">Indexer proxy</span>
                <span className="text-[13px] text-[var(--k-text-muted)]">{proxy ? 'On for 1 indexer' : 'Off'}</span>
              </span>
              <ChevronRight aria-hidden size={18} className="mt-0.5 shrink-0 transition-transform duration-200 group-data-[panel-open]:rotate-90" />
            </Collapsible.Trigger>
            <Collapsible.Panel>
              <form className="flex flex-col gap-3 border-t border-[var(--k-border)] px-4 py-3" onSubmit={(e) => { e.preventDefault(); proxySave.run(true, 'Saved. The proxy answers.'); }}>
                <p className="text-[13px] text-[var(--k-text-muted)]">For an indexer that blocks your address. Used by Digital Carnage Usenet Indexer Community Edition.</p>
                <div ref={proxyField}><TextField label="Proxy address" value={proxy} onChange={setProxy} /></div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit">Save and test</Button>
                  <SaveResult s={proxySave.s} />
                </div>
              </form>
            </Collapsible.Panel>
          </Collapsible.Root>
        </Block>
      </div>

      <KeyDialog pick={pick} state={state} close={() => setPick(null)} back={() => { setPick(null); focusSearch(); }} />
      <EditDialog ix={editing} state={state} close={() => setEditing(null)} />
      <LookupDialog which={lookup} state={state} close={() => setLookup(null)} />
    </main>
  );
}
