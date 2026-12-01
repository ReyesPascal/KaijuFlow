// PROTOTYPE, throwaway. Variant J: Indexers. One card per indexer, all the same anatomy, on the strict grid;
// "Add indexer" fills the next cell. Title lookups as two cards on the same grid; the proxy under a closed "Advanced".
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight, Plus } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, Card, Modal, SaveResult, Section, StateLine, TextField, Toggle, card, grid, wrap, useFakeSave, type Tone } from './ui';
import { PresetPicker, Steps } from './parts';
import { Usage } from './Status';
import type { Intent } from './index';

const healthTone: Record<Indexer['health'], Tone> = { ok: 'ok', failing: 'danger', off: 'off', checking: 'checking' };

function IndexerCard({ ix, state, onEdit }: { ix: Indexer; state: ViewState; onEdit: (ix: Indexer) => void }) {
  const [on, setOn] = useState(ix.enabled);
  const loading = state === 'loading';
  const failing = ix.health === 'failing' && on && !loading;
  const tone: Tone = loading ? 'checking' : !on ? 'off' : healthTone[ix.health];
  const words = loading ? 'Checking…' : !on ? 'Switched off. Kaiju Search skips it.' : ix.message;
  return (
    <Card as="li" id={`j-ix-${ix.id}`} title={ix.name} muted={!on} tone={failing ? 'danger' : undefined}
      control={<Toggle checked={on} onChange={setOn} label={`Use ${ix.name}`} />}
      state={<StateLine tone={tone}>{words}</StateLine>}
      note={<>{loading ? 'Checking…' : on ? `Checked ${ix.lastCheck}` : 'Not checked while off'}{ix.viaProxy && '. Through the indexer proxy'}</>}
      action={failing
        ? <Button kind="primary" onClick={() => onEdit(ix)}>Update API key</Button>
        : <Button kind="quiet" onClick={() => onEdit(ix)} disabled={loading}>Edit<span className="sr-only"> {ix.name}</span></Button>}>
      <p className="-mt-1 text-[13px] text-[var(--j-text-muted)] [overflow-wrap:anywhere]">{ix.url}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Usage label="Downloads today" used={ix.downloadsToday} limit={ix.downloadsLimit} />
        <Usage label="Searches today" used={ix.searchesToday} limit={ix.searchesLimit} />
      </div>
      <p className="mt-auto text-[13px] text-[var(--j-text-muted)]">
        Kaiju Search asks it by <span className="font-medium text-[var(--j-text)]">{ix.idSearch.join(', ')}</span>
      </p>
    </Card>
  );
}

function AddCard({ onAdd, first }: { onAdd: () => void; first?: boolean }) {
  return (
    <li className={clsx(card, 'flex min-h-[200px] flex-col items-start justify-center gap-3 border-dashed border-[var(--j-border-strong)] bg-transparent p-5')}>
      <h3 className="j-display text-[20px] font-bold leading-tight">{first ? 'No indexers yet' : 'Add another indexer'}</h3>
      <p className="max-w-[48ch] text-[13px] text-[var(--j-text-muted)]">Pick yours from the list and paste its API key. KaijuFlow runs a test search before adding it.</p>
      <Button onClick={onAdd}><Plus aria-hidden size={16} strokeWidth={2.5} />Add indexer</Button>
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
            <p className="text-[13px] text-[var(--j-text-muted)]">Address: {pick.url}</p>
          )}
          <TextField label="API key" value={key} onChange={setKey} type="password" autoFocus={pick !== 'manual'}
            hint={pick !== 'manual' ? <>Find it on <a className="font-medium text-[var(--j-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : undefined} />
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

function LookupDialog({ which, state, close, returnTo }: { which: 'tmdb' | 'tvdb' | null; state: ViewState; close: () => void; returnTo?: React.RefObject<HTMLButtonElement | null> }) {
  const [key, setKey] = useState(''); const [pin, setPin] = useState('');
  const save = useFakeSave();
  return (
    <Modal open={!!which} onOpenChange={(o) => !o && close()} returnTo={returnTo} wide title={which === 'tmdb' ? 'TMDB key' : 'TVDB key (optional)'}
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

export function IndexersPage({ state, intent }: { state: ViewState; intent: Intent }) {
  const [adding, setAdding] = useState(false);
  const addBtn = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<Indexer | null>(null);
  const [lookup, setLookup] = useState<'tmdb' | 'tvdb' | null>(null);
  const lookupBtn = { tmdb: useRef<HTMLButtonElement>(null), tvdb: useRef<HTMLButtonElement>(null) };
  const lookupReturn = useRef<HTMLButtonElement | null>(null);
  const openLookup = (k: 'tmdb' | 'tvdb') => { lookupReturn.current = lookupBtn[k].current; setLookup(k); };
  const [adv, setAdv] = useState(false);
  const [proxy, setProxy] = useState('socks5://10.0.0.2:1080');
  const proxySave = useFakeSave();
  const list = state === 'empty' ? [] : fixtureIndexers;
  const loading = state === 'loading';
  const on = list.filter((i) => i.enabled);
  const summary = state === 'empty' ? 'None yet'
    : loading ? 'Checking each indexer…'
    : `${on.filter((i) => i.health === 'ok').length} answering, ${on.filter((i) => i.health === 'failing').length} failing, ${list.length - on.length} off`;

  useEffect(() => {
    if (!intent) return;
    const at = intent.at;
    if (at === 'add') setAdding(true);
    else if (at === 'tmdb' || at === 'tvdb') openLookup(at);
    else if (at === 'proxy') { setAdv(true); setTimeout(() => document.getElementById('j-proxy')?.focus(), 50); }
    else { const el = document.getElementById(`j-ix-${at}`); el?.scrollIntoView({ block: 'center' }); el?.focus(); }
  }, [intent]);

  const lookups = [
    { k: 'tmdb' as const, name: 'TMDB', need: 'Needed', lead: state === 'empty' ? 'Not checked: no key yet' : 'Checked 2 min ago',
      tone: (state === 'empty' ? 'off' : state === 'error' ? 'danger' : loading ? 'checking' : 'ok') as Tone,
      text: state === 'empty' ? 'No key yet' : state === 'error' ? 'Key not valid' : loading ? 'Checking…' : titleLookups.tmdb.message,
      detail: state === 'error' ? errors.tmdb : state === 'empty' ? 'Needed for search. Free; the walkthrough takes a few steps.' : 'API Read Access Token, saved.',
      action: state === 'empty' ? 'Add key' : state === 'error' ? 'Update key' : 'Change key' },
    { k: 'tvdb' as const, name: 'TVDB', need: 'Optional', lead: 'Not checked: no key yet', tone: 'off' as Tone, text: 'Not set',
      detail: 'Finds more TV releases. Free for personal use if TVDB approves it; subscriber keys also need a PIN.', action: 'Set up TVDB' },
  ];

  return (
    <div className={clsx(wrap, 'flex flex-col gap-10 py-10')}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="j-display text-[34px] font-bold leading-tight tracking-[-0.01em]">Indexers</h1>
          <p className="mt-1 text-[var(--j-text-muted)]">Where KaijuFlow searches for releases, and the title lookups that help it.</p>
        </div>
        <Button ref={addBtn} kind="primary" onClick={() => setAdding(true)}><Plus aria-hidden size={16} strokeWidth={2.5} />Add indexer</Button>
      </div>

      <Section title="Your indexers" aside={<span className="text-[13px] text-[var(--j-text-muted)]">{summary}</span>}>
        <ul className={grid} aria-busy={loading} aria-label="Indexers">
          {[...(loading ? fixtureIndexers : list)].sort((a, b) => Number(b.health === 'failing') - Number(a.health === 'failing'))
            .map((ix) => <IndexerCard key={ix.id} ix={ix} state={state} onEdit={setEditing} />)}
          {!loading && <AddCard onAdd={() => setAdding(true)} first={list.length === 0} />}
        </ul>
      </Section>

      <Section title="Title lookups" aside={<span className="text-[13px] text-[var(--j-text-muted)]">Turn a title into the IDs indexers search by</span>}>
        <div className={grid}>
          {lookups.map((r) => (
            <Card key={r.k} title={r.name} tone={r.tone === 'danger' ? 'danger' : undefined}
              control={<span className="rounded-full border border-[var(--j-border-strong)] px-2 text-[13px] leading-6 text-[var(--j-text-muted)]">{r.need}</span>}
              state={<StateLine tone={r.tone}>{r.text}</StateLine>}
              note={r.lead}
              action={<Button ref={lookupBtn[r.k]} kind={r.k === 'tmdb' && (r.tone === 'danger' || state === 'empty') ? 'primary' : 'secondary'} onClick={() => openLookup(r.k)}>{r.action}</Button>}>
              <p className="text-[13px] text-[var(--j-text-muted)]">{r.detail}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Collapsible.Root open={adv} onOpenChange={setAdv} className="border-t border-[var(--j-border)] pt-4">
        <Collapsible.Trigger className="group flex min-h-11 items-center gap-2 rounded-[var(--j-radius-sm)] pr-2 text-[15px] font-semibold">
          <ChevronRight aria-hidden size={18} className="transition-transform duration-200 group-data-[panel-open]:rotate-90" />
          Advanced
          <span className="font-normal text-[var(--j-text-muted)]">Indexer proxy</span>
        </Collapsible.Trigger>
        <Collapsible.Panel className="pt-4">
          <div className={grid}>
            <form onSubmit={(e) => { e.preventDefault(); proxySave.run(true, 'Saved. The proxy answers.'); }} className="flex">
              <Card title="Indexer proxy" as="section" className="flex-1"
                state={<StateLine tone="ok">Used by 1 indexer</StateLine>}
                note={<SaveResult s={proxySave.s} />}
                action={<Button kind="primary" type="submit" disabled={proxySave.s.phase === 'busy'}>Save and test</Button>}>
                <p className="text-[13px] text-[var(--j-text-muted)]">For an indexer that blocks your address. Used by Digital Carnage Usenet Indexer Community Edition.</p>
                <TextField id="j-proxy" label="Proxy address" value={proxy} onChange={setProxy} />
              </Card>
            </form>
          </div>
        </Collapsible.Panel>
      </Collapsible.Root>

      <AddDialog open={adding} setOpen={setAdding} state={state} returnTo={addBtn} />
      <EditDialog ix={editing} state={state} close={() => setEditing(null)} />
      <LookupDialog which={lookup} state={state} close={() => setLookup(null)} returnTo={lookupReturn} />
    </div>
  );
}
