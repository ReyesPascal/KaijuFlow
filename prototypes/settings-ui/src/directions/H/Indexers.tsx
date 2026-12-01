// PROTOTYPE, throwaway. Variant H: Indexers as one A-style table (name / state / downloads / searches /
// asked by / on / action), the failing row tinted with its fix; Title lookups below; the proxy under "Advanced".
import { useEffect, useRef, useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight, Plus } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Button, FormRow, Input, Modal, SaveResult, Section, StateLine, TextField, Toggle, useFakeSave, type Tone } from './ui';
import { PresetPicker, Steps } from './parts';
import type { Intent } from './index';

const healthTone: Record<Indexer['health'], Tone> = { ok: 'ok', failing: 'danger', off: 'off', checking: 'checking' };
const host = (u: string) => new URL(u).hostname;

function Use({ used, limit }: { used?: number; limit?: number }) {
  if (used === undefined) return <span className="text-[var(--h-text-muted)]">Not reported</span>;
  if (!limit) return <span className="num">{used}</span>;
  const pct = Math.min(1, used / limit);
  return (
    <span className="h-use">
      <span className="num"><strong className="font-semibold">{used}</strong> <span className="text-[var(--h-text-muted)]">of {limit}</span></span>
      <span className="bar" role="meter" aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit} aria-label={`${used} of ${limit} used`}>
        <span className={pct > 0.8 ? 'hi' : ''} style={{ width: `${pct * 100}%` }} />
      </span>
    </span>
  );
}

function Row({ ix, onEdit }: { ix: Indexer; onEdit: (ix: Indexer, opener: HTMLElement | null) => void }) {
  const [on, setOn] = useState(ix.enabled);
  const failing = ix.health === 'failing' && on;
  const tone: Tone = !on ? 'off' : healthTone[ix.health];
  const words = !on ? 'Off' : ix.health === 'failing' ? 'Failing' : ix.message;
  return (
    <tr className={failing ? 'bad' : !on ? 'off' : undefined}>
      <td className="lbl wide">
        {ix.name}
        <span className="sub font-normal">{host(ix.url)}{ix.viaProxy && ', through the proxy'}</span>
      </td>
      <td className="wide" data-label="State">
        <StateLine tone={tone}>{words}</StateLine>
        <span className={`sub${failing ? ' bad' : ''}`}>{failing ? `${ix.message}. Paste a new key from your ${ix.name} profile.` : !on ? 'Kaiju Search skips it.' : `Checked ${ix.lastCheck}`}</span>
      </td>
      <td className="tag" data-label="Downloads today">{on ? <Use used={ix.downloadsToday} limit={ix.downloadsLimit} /> : <span className="text-[var(--h-text-muted)]">–</span>}</td>
      <td className="tag" data-label="Searches today">{on ? <Use used={ix.searchesToday} limit={ix.searchesLimit} /> : <span className="text-[var(--h-text-muted)]">–</span>}</td>
      <td className="hide-sm" data-label="Asked by">{ix.idSearch.map((x) => <span key={x} className="h-chip">{x}</span>)}</td>
      <td data-label="On" className="whitespace-nowrap"><Toggle checked={on} onChange={setOn} label={`Use ${ix.name}`} /></td>
      <td className="end">
        {failing
          ? <Button kind="primary" onClick={(e) => onEdit(ix, e.currentTarget)}>Fix API key</Button>
          : <Button kind="quiet" onClick={(e) => onEdit(ix, e.currentTarget)}>Edit<span className="sr-only"> {ix.name}</span></Button>}
      </td>
    </tr>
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
            <p className="text-[13px] text-[var(--h-text-muted)]">Address: {pick.url}</p>
          )}
          <TextField label="API key" value={key} onChange={setKey} type="password" autoFocus={pick !== 'manual'}
            hint={pick !== 'manual' ? <>Find it on <a className="font-medium text-[var(--h-accent-text)] underline underline-offset-[3px]" href={pick.website} target="_blank" rel="noreferrer">your {pick.name} profile<span className="sr-only"> (opens in a new tab)</span></a>.</> : undefined} />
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
        <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); const bad = state === 'error' && which === 'tmdb'; save.run(!bad, bad ? errors.tmdb : 'Key works'); }}>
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

export function IndexersPage({ state, intent, take }: { state: ViewState; intent: Intent | null; take: () => Intent | null }) {
  const [adding, setAdding] = useState(false);
  const addBtn = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState<Indexer | null>(null);
  const [lookup, setLookup] = useState<'tmdb' | 'tvdb' | null>(null);
  const [adv, setAdv] = useState(false);
  const advRef = useRef<HTMLButtonElement>(null);
  const [proxy, setProxy] = useState('socks5://10.0.0.2:1080');
  const proxySave = useFakeSave();
  const list = state === 'empty' ? [] : fixtureIndexers;
  const loading = state === 'loading';
  const on = list.filter((i) => i.enabled);
  const summary = state === 'empty' ? 'None yet. Add one to start finding releases.'
    : loading ? 'Checking each indexer…'
    : `${on.filter((i) => i.health === 'ok').length} answering, ${on.filter((i) => i.health === 'failing').length} failing, ${list.length - on.length} off`;

  // A search result can ask this page to open something.
  useEffect(() => {
    if (!intent) return;
    if (intent.kind === 'add') { take(); setAdding(true); }
    else if (intent.kind === 'edit') { take(); setEditing(fixtureIndexers.find((i) => i.id === intent.id) ?? null); }
    else if (intent.kind === 'lookup') { take(); setLookup(intent.which); }
    else if (intent.kind === 'proxy') { take(); setAdv(true); setTimeout(() => advRef.current?.focus(), 50); }
  }, [intent, take]);

  return (
    <main className="h-wrap flex flex-col gap-6 py-6">
      <div className="h-pagehead">
        <div>
          <h1>Indexers</h1>
          <p>{summary}</p>
        </div>
        <Button ref={addBtn} kind="primary" onClick={() => setAdding(true)}><Plus aria-hidden size={15} strokeWidth={2.5} />Add indexer</Button>
      </div>

      {list.length === 0 && !loading ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--h-radius)] border border-dashed border-[var(--h-border-strong)] bg-[var(--h-surface)] px-4 py-3">
          <p className="max-w-[70ch] text-[var(--h-text-muted)]">No indexers yet. Pick yours from the list and paste its API key; KaijuFlow runs a test search before adding it.</p>
          <Button kind="primary" onClick={() => setAdding(true)}>Add your first indexer</Button>
        </div>
      ) : (
        <table className="h-table ix" aria-busy={loading}>
          <colgroup>
            <col style={{ width: 230 }} /><col /><col style={{ width: 130 }} /><col style={{ width: 130 }} /><col style={{ width: 150 }} /><col style={{ width: 96 }} /><col style={{ width: 120 }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Name</th><th scope="col">State</th><th scope="col">Downloads today</th><th scope="col">Searches today</th>
              <th scope="col">Asked by</th><th scope="col">On</th><th scope="col" className="end"><span className="sr-only">Action</span></th>
            </tr>
          </thead>
          <tbody>
            {loading
              ? fixtureIndexers.map((ix) => (
                  <tr key={ix.id}>
                    <td className="lbl">{ix.name}</td><td data-label="State"><StateLine tone="checking">Checking…</StateLine></td>
                    <td className="hide-sm"><span aria-hidden className="h-skel block h-3 w-20" /></td><td className="hide-sm"><span aria-hidden className="h-skel block h-3 w-20" /></td>
                    <td className="hide-sm" /><td className="hide-sm" /><td className="hide-sm" />
                  </tr>
                ))
              : [...list].sort((a, b) => Number(b.health === 'failing') - Number(a.health === 'failing'))
                  .map((ix) => <Row key={ix.id} ix={ix} onEdit={(x) => setEditing(x)} />)}
          </tbody>
        </table>
      )}

      <Section title="Title lookups" note="Turn a title into the IDs indexers search by">
        <table className="h-table">
          <colgroup><col style={{ width: 230 }} /><col /><col style={{ width: 160 }} /></colgroup>
          <thead><tr><th scope="col">Service</th><th scope="col">State</th><th scope="col" className="end"><span className="sr-only">Action</span></th></tr></thead>
          <tbody>
            {[
              { k: 'tmdb' as const, name: 'TMDB', need: 'Needed',
                tone: (state === 'empty' ? 'off' : state === 'error' ? 'danger' : loading ? 'checking' : 'ok') as Tone,
                text: state === 'empty' ? 'No key yet' : state === 'error' ? 'Key not valid' : loading ? 'Checking…' : titleLookups.tmdb.message,
                sub: state === 'error' ? errors.tmdb : undefined,
                action: state === 'empty' ? 'Add key' : state === 'error' ? 'Update key' : 'Change key', primary: state === 'empty' || state === 'error' },
              { k: 'tvdb' as const, name: 'TVDB', need: 'Optional', tone: 'off' as Tone, text: 'Not set', sub: 'Finds more TV releases.', action: 'Set up TVDB', primary: false },
            ].map((r) => (
              <tr key={r.k} className={r.tone === 'danger' ? 'bad' : undefined}>
                <td className="lbl">{r.name}<span className="sub font-normal">{r.need}</span></td>
                <td data-label="State"><StateLine tone={r.tone}>{r.text}</StateLine>{r.sub && <span className={`sub${r.tone === 'danger' ? ' bad' : ''}`}>{r.sub}</span>}</td>
                <td className="end"><Button kind={r.primary ? 'primary' : 'secondary'} onClick={() => setLookup(r.k)}>{r.action}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Collapsible.Root open={adv} onOpenChange={setAdv} className="border-t border-[var(--h-border)] pt-3">
        <Collapsible.Trigger ref={advRef} className="group flex min-h-8 max-sm:min-h-11 items-center gap-2 rounded-[var(--h-radius-sm)] pr-2 text-[14px] font-semibold">
          <ChevronRight aria-hidden size={16} className="transition-transform duration-200 group-data-[panel-open]:rotate-90" />
          Advanced
          <span className="font-normal text-[var(--h-text-muted)]">Indexer proxy</span>
        </Collapsible.Trigger>
        <Collapsible.Panel className="pt-3">
          <form className="h-form" onSubmit={(e) => { e.preventDefault(); proxySave.run(true, 'Saved. The proxy answers.'); }}>
            <FormRow label="Proxy address" id="h-proxy" hint="For an indexer that blocks your address. Used by Digital Carnage Usenet Indexer Community Edition.">
              <Input id="h-proxy" value={proxy} onChange={setProxy} className="max-w-[420px]" hasHint />
            </FormRow>
            <div className="foot">
              <Button kind="primary" type="submit">Save and test</Button>
              <SaveResult s={proxySave.s} />
            </div>
          </form>
        </Collapsible.Panel>
      </Collapsible.Root>

      <AddDialog open={adding} setOpen={setAdding} state={state} returnTo={addBtn} />
      <EditDialog ix={editing} state={state} close={() => setEditing(null)} />
      <LookupDialog which={lookup} state={state} close={() => setLookup(null)} />
    </main>
  );
}
