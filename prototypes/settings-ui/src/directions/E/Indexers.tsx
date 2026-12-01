// PROTOTYPE, throwaway. Direction E: Indexers. One card per indexer with a small usage meter;
// Title lookups on the same page; the indexer proxy under a closed "Advanced".
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Meter } from '@base-ui/react/meter';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight, Plus } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, Modal, SaveResult, Section, StateLine, TextField, Toggle, card, useFakeSave, type Tone } from './ui';
import { PresetPicker, Steps } from './parts';

const wrap = 'mx-auto max-w-[1180px] px-4 sm:px-5';
const healthTone: Record<Indexer['health'], Tone> = { ok: 'ok', failing: 'danger', off: 'off', checking: 'checking' };

function Usage({ label, used, limit }: { label: string; used?: number; limit?: number }) {
  if (used === undefined) return null;
  if (!limit) return <p className="text-[13px] text-[var(--e-text-muted)]">{label}: {used}, no daily limit reported</p>;
  const pct = used / limit;
  return (
    <Meter.Root value={used} max={limit} className="flex flex-col gap-1.5" aria-valuetext={`${used} of ${limit}`}>
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <Meter.Label className="text-[var(--e-text-muted)]">{label}</Meter.Label>
        <span className="tabular-nums"><strong className="font-semibold">{used}</strong> <span className="text-[var(--e-text-muted)]">of {limit}</span></span>
      </div>
      <Meter.Track className="h-1.5 overflow-hidden rounded-full bg-[var(--e-sunken)]">
        <Meter.Indicator className={clsx('h-full rounded-full', pct > 0.8 ? 'bg-[var(--e-warn)]' : 'bg-[var(--e-accent-text)]')} />
      </Meter.Track>
    </Meter.Root>
  );
}

function IndexerCard({ ix, state, onEdit }: { ix: Indexer; state: ViewState; onEdit: (ix: Indexer) => void }) {
  const [on, setOn] = useState(ix.enabled);
  const failing = ix.health === 'failing' && on;
  const tone: Tone = !on ? 'off' : healthTone[ix.health];
  const words = !on ? 'Switched off. Kaiju Search skips it.' : ix.health === 'failing' ? 'Failing' : ix.message;
  return (
    <li className={clsx(card, 'flex flex-col overflow-hidden', failing && 'border-[var(--e-danger)] md:col-span-2', !on && 'bg-[var(--e-bg)]')}>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className={clsx('e-display text-[20px] font-bold leading-tight', !on && 'text-[var(--e-text-muted)]')}>{ix.name}</h2>
            <p className="mt-0.5 text-[13px] text-[var(--e-text-muted)] [overflow-wrap:anywhere]">{ix.url}</p>
          </div>
          <Toggle checked={on} onChange={setOn} label={`Use ${ix.name}`} />
        </div>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <StateLine tone={tone}>{words}</StateLine>
          {on && <span className="text-[13px] text-[var(--e-text-muted)]">Checked {ix.lastCheck}</span>}
        </div>
        {on && !failing && (ix.downloadsToday !== undefined || ix.searchesToday !== undefined) && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Usage label="Downloads today" used={ix.downloadsToday} limit={ix.downloadsLimit} />
            <Usage label="Searches today" used={ix.searchesToday} limit={ix.searchesLimit} />
          </div>
        )}
        {on && !failing && ix.downloadsToday === undefined && <p className="text-[13px] text-[var(--e-text-muted)]">Usage not reported by this indexer.</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <p className="text-[13px] text-[var(--e-text-muted)]">
            Kaiju Search asks it by <span className="font-medium text-[var(--e-text)]">{ix.idSearch.join(', ')}</span>
            {ix.viaProxy && <>. Goes through the indexer proxy</>}
          </p>
          {!failing && <Button kind="quiet" onClick={() => onEdit(ix)} disabled={state === 'loading'}>Edit<span className="sr-only"> {ix.name}</span></Button>}
        </div>
      </div>
      {failing ? (
        <div className="flex flex-col gap-3 border-t border-[var(--e-danger)] bg-[var(--e-danger-soft)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium text-[var(--e-danger)]">{ix.message}. Paste a new API key from your {ix.name} profile.</p>
          <Button kind="primary" onClick={() => onEdit(ix)}>Update API key</Button>
        </div>
      ) : null}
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
            <p className="text-[13px] text-[var(--e-text-muted)]">Address: {pick.url}</p>
          )}
          <TextField label="API key" value={key} onChange={setKey} type="password" autoFocus={pick !== 'manual'}
            hint={pick !== 'manual' ? <>Find it on <a className="font-medium text-[var(--e-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : undefined} />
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

export function IndexersPage({ state }: { state: ViewState }) {
  const [adding, setAdding] = useState(false);
  const addBtn = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<Indexer | null>(null);
  const [lookup, setLookup] = useState<'tmdb' | 'tvdb' | null>(null);
  const [proxy, setProxy] = useState('socks5://10.0.0.2:1080');
  const proxySave = useFakeSave();
  const list = state === 'empty' ? [] : fixtureIndexers;
  const loading = state === 'loading';
  const on = list.filter((i) => i.enabled);
  const summary = state === 'empty' ? 'None yet'
    : loading ? 'Checking each indexer…'
    : `${on.filter((i) => i.health === 'ok').length} answering, ${on.filter((i) => i.health === 'failing').length} failing, ${list.length - on.length} off`;

  return (
    <main className={clsx(wrap, 'flex flex-col gap-12 py-10')}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="e-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Indexers</h1>
          <p className="mt-1 text-[var(--e-text-muted)]">{summary}</p>
        </div>
        <Button ref={addBtn} kind="primary" onClick={() => setAdding(true)}><Plus aria-hidden size={16} strokeWidth={2.5} />Add indexer</Button>
      </div>

      {loading ? (
        <ul className="grid gap-4 md:grid-cols-2" aria-busy aria-label="Indexers">
          {fixtureIndexers.map((ix) => (
            <li key={ix.id} className={clsx(card, 'flex flex-col gap-4 p-5')}>
              <span className="e-display text-[20px] font-bold">{ix.name}</span>
              <StateLine tone="checking">Checking…</StateLine>
              <span aria-hidden className="e-skel block h-1.5 w-full" />
            </li>
          ))}
        </ul>
      ) : list.length === 0 ? (
        <div className={clsx(card, 'flex flex-col items-start gap-3 border-dashed p-8')}>
          <h2 className="e-display text-[20px] font-bold">No indexers yet</h2>
          <p className="max-w-[60ch] text-[var(--e-text-muted)]">An indexer is where KaijuFlow finds releases. Pick yours from the list and paste its API key; KaijuFlow runs a test search before adding it.</p>
          <Button kind="primary" onClick={() => setAdding(true)}>Add your first indexer</Button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" aria-label="Indexers">
          {[...list].sort((a, b) => Number(b.health === 'failing') - Number(a.health === 'failing'))
            .map((ix) => <IndexerCard key={ix.id} ix={ix} state={state} onEdit={setEditing} />)}
        </ul>
      )}

      <Section title="Title lookups" aside={<span className="text-[13px] text-[var(--e-text-muted)]">Turn a title into the IDs indexers search by</span>}>
        <ul className={clsx(card, 'divide-y divide-[var(--e-border)]')}>
          {[
            { k: 'tmdb' as const, name: 'TMDB', need: 'Needed',
              tone: (state === 'empty' ? 'off' : state === 'error' ? 'danger' : loading ? 'checking' : 'ok') as Tone,
              text: state === 'empty' ? 'No key yet' : state === 'error' ? errors.tmdb : loading ? 'Checking…' : titleLookups.tmdb.message,
              action: state === 'empty' ? 'Add key' : 'Change key' },
            { k: 'tvdb' as const, name: 'TVDB', need: 'Optional', tone: 'off' as Tone, text: titleLookups.tvdb.message, action: 'Set up TVDB' },
          ].map((r) => (
            <li key={r.k} className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-center">
              <span><span className="font-semibold">{r.name}</span> <span className="text-[13px] text-[var(--e-text-muted)]">{r.need}</span></span>
              <StateLine tone={r.tone}>{r.text}</StateLine>
              <Button onClick={() => setLookup(r.k)} className="justify-self-start">{r.action}</Button>
            </li>
          ))}
        </ul>
      </Section>

      <Collapsible.Root className="border-t border-[var(--e-border)] pt-4">
        <Collapsible.Trigger className="group flex min-h-11 items-center gap-2 rounded-[var(--e-radius-sm)] pr-2 text-[15px] font-semibold">
          <ChevronRight aria-hidden size={18} className="transition-transform duration-200 group-data-[panel-open]:rotate-90" />
          Advanced
          <span className="font-normal text-[var(--e-text-muted)]">Indexer proxy</span>
        </Collapsible.Trigger>
        <Collapsible.Panel className="pt-4">
          <form className={clsx(card, 'flex max-w-[640px] flex-col gap-4 p-5')} onSubmit={(e) => { e.preventDefault(); proxySave.run(true, 'Saved. The proxy answers.'); }}>
            <p className="text-[var(--e-text-muted)]">Send searches for some indexers through a proxy, for an indexer that blocks your address. Used by Digital Carnage Usenet Indexer Community Edition.</p>
            <TextField label="Proxy address" value={proxy} onChange={setProxy} />
            <div className="flex flex-wrap items-center gap-3">
              <Button kind="primary" type="submit">Save and test</Button>
              <SaveResult s={proxySave.s} />
            </div>
          </form>
        </Collapsible.Panel>
      </Collapsible.Root>

      <AddDialog open={adding} setOpen={setAdding} state={state} returnTo={addBtn} />
      <EditDialog ix={editing} state={state} close={() => setEditing(null)} />
      <LookupDialog which={lookup} state={state} close={() => setLookup(null)} />
      <SlashToAdd onSlash={() => setAdding(true)} disabled={adding || !!editing || !!lookup} />
    </main>
  );
}

/** `/` opens Add indexer with its search focused. */
function SlashToAdd({ onSlash, disabled }: { onSlash: () => void; disabled: boolean }) {
  useEffect(() => {
    if (disabled) return;
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !(t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) { e.preventDefault(); onSlash(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [disabled, onSlash]);
  return null;
}
