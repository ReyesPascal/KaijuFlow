// PROTOTYPE, throwaway. Indexers: list on the left (indexers, title lookups, Advanced), a live form on the right
// whose Save runs a test and says the result in words, right under the button.
import { useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight, Plus } from 'lucide-react';
import { errors, indexers, titleLookups, tvdbSteps, tmdbSteps } from '../../shared/fixtures';
import type { Indexer, Preset } from '../../shared/types';
import type { Ctx } from './index';
import { Button, Field, MasterList, MOD, Skeleton, State, TestResult, Toggle, useTest, type Tone } from './ui';
import { PresetPicker } from './Presets';

const toneOf = (x: Indexer): Tone => (x.health === 'ok' ? 'ok' : x.health === 'failing' ? 'bad' : 'off');
const usage = (x: Indexer) =>
  x.downloadsLimit ? `${x.downloadsToday} of ${x.downloadsLimit} downloads today` : 'No daily limit known';

export function IndexersPage(c: Ctx) {
  const empty = c.state === 'empty';
  const list = empty ? [] : indexers;
  const first = c.intent ?? (empty ? 'add' : 'ng');
  const [sel, setSel] = useState(first);
  const [adv, setAdv] = useState(first === 'proxy');
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(indexers.map((x) => [x.id, x.enabled])));

  if (c.state === 'loading') return (
    <div className="d-split">
      <section className="d-master"><h1 className="d-h1">Indexers</h1><State tone="busy">Checking indexers…</State><Skeleton lines={5} /></section>
      <section className="d-detail"><Skeleton lines={6} /></section>
    </div>
  );

  const lookups = [
    { id: 'tmdb', name: 'TMDB', tone: (c.state === 'error' ? 'bad' : empty ? 'warn' : 'ok') as Tone, words: c.state === 'error' ? 'Key not valid' : empty ? 'Needed: not set' : titleLookups.tmdb.message },
    { id: 'tvdb', name: 'TVDB', tone: 'off' as Tone, words: 'Optional, not set' },
  ];

  return (
    <div className="d-split">
      <section className="d-master" aria-labelledby="d-ix-h">
        <div className="d-master-head">
          <h1 id="d-ix-h" className="d-h1">Indexers</h1>
          <Button kind={sel === 'add' ? 'quiet' : 'plain'} onClick={() => setSel('add')} aria-current={sel === 'add' ? 'true' : undefined}>
            <Plus size={14} aria-hidden /> Add indexer
          </Button>
        </div>
        {list.length === 0
          ? <p className="d-muted d-empty">No indexers yet. Add one to start searching.</p>
          : <MasterList label="Indexers" items={list} selected={sel} onSelect={setSel} render={(x) => (
              <>
                <span className="d-row-name">{x.name}</span>
                <State tone={on[x.id] ? toneOf(x) : 'off'}>{on[x.id] ? (x.health === 'failing' ? 'Login failed' : x.health === 'off' ? 'Off' : x.message) : 'Off'}</State>
                {on[x.id] && x.health !== 'failing' && <span className="d-row-meta">{usage(x)}</span>}
              </>
            )} />}

        <h2 className="d-group">Title lookups</h2>
        <MasterList label="Title lookups" items={lookups} selected={sel} onSelect={setSel} render={(x) => (
          <><span className="d-row-name">{x.name}</span><State tone={x.tone}>{x.words}</State></>
        )} />

        <Collapsible.Root open={adv} onOpenChange={setAdv} className="d-adv">
          <Collapsible.Trigger className="d-adv-trigger">
            <ChevronRight size={14} aria-hidden className="d-chev" /> Advanced
          </Collapsible.Trigger>
          <Collapsible.Panel>
            <MasterList label="Advanced" items={[{ id: 'proxy', name: 'Indexer proxy' }]} selected={sel} onSelect={setSel} render={(x) => (
              <><span className="d-row-name">{x.name}</span><State tone="ok">Used by 1 indexer</State></>
            )} />
          </Collapsible.Panel>
        </Collapsible.Root>
      </section>

      <section className="d-detail" aria-live="off">
        {sel === 'add' ? <AddIndexer key="add" c={c} /> :
          sel === 'tmdb' ? <Tmdb key="tmdb" c={c} /> :
          sel === 'tvdb' ? <Tvdb key="tvdb" /> :
          sel === 'proxy' ? <Proxy key="proxy" /> :
          <IndexerForm key={sel} c={c} x={list.find((x) => x.id === sel) ?? list[0]} on={on[sel] ?? true}
            setOn={(v) => setOn({ ...on, [sel]: v })} />}
      </section>
    </div>
  );
}

function IndexerForm({ x, c, on, setOn }: { x: Indexer; c: Ctx; on: boolean; setOn: (v: boolean) => void }) {
  const [url, setUrl] = useState(x.url);
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState('');
  const [removed, setRemoved] = useState(false);
  const t = useTest();
  const failing = x.health === 'failing';
  const id = `d-ix-${x.id}`;

  const save = () => t.run(() => {
    if (c.state === 'error') return { ok: false, text: errors.indexerTest };
    if (failing && !key) return { ok: false, text: x.message + '. Paste the key from your profile page on the indexer.' };
    return { ok: true, text: 'Saved. Test search worked: 24 Sources for Dune: Part Two (2024).' };
  });

  if (removed) return (
    <div className="d-detail-head"><p role="status" className="d-text">Removed {x.name}. <button type="button" className="d-link" onClick={() => setRemoved(false)}>Undo</button></p></div>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}
      onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); save(); } }}>
      <div className="d-detail-head">
        <h2 className="d-h2">{x.name}</h2>
        <State tone={on ? toneOf(x) : 'off'}>{on ? x.message : 'Off'}</State>
        <span className="d-muted">Checked {x.lastCheck}</span>
      </div>

      {failing && on && (
        <div className="d-callout d-tone-bad">
          <p><strong>{x.message}.</strong> The key may have been reset on {x.name}’s site. Copy it from your profile page there and paste it below.</p>
          <Button kind="primary" onClick={() => document.getElementById(`${id}-key`)?.focus()}>Paste a new key</Button>
        </div>
      )}

      <div className="d-form-row">
        <Toggle id={`${id}-on`} checked={on} onChange={(v) => { setOn(v); setSaved(v ? 'Saved: searched again' : 'Saved: not searched'); }} label="Search this indexer" />
        <span role="status" className="d-inline-ok">{saved && <State tone="ok">{saved}</State>}</span>
      </div>

      <div className="d-fields">
        <Field id={`${id}-url`} label="Address">
          <input id={`${id}-url`} className="d-input" value={url} onChange={(e) => setUrl(e.target.value)} spellCheck={false} />
        </Field>
        <Field id={`${id}-key`} label="API key" hint={failing ? 'The saved key was refused.' : 'Saved. Leave empty to keep it.'}>
          <input id={`${id}-key`} className="d-input d-mono-ish" value={key} onChange={(e) => setKey(e.target.value)}
            placeholder={failing ? 'Paste the new key' : '••••••••••••••••a91c'} autoComplete="off" spellCheck={false}
            aria-describedby={`${id}-key-hint`} aria-invalid={failing && c.state !== 'normal' ? true : undefined} />
        </Field>
      </div>

      <dl className="d-dl">
        <dt>Kaiju Search asks by</dt><dd>{x.idSearch.join(', ')}</dd>
        <dt>Downloads</dt><dd>{x.downloadsLimit ? <><span className="d-num">{x.downloadsToday}</span> of <span className="d-num">{x.downloadsLimit}</span> today</> : 'Limit not known'}</dd>
        <dt>Searches</dt><dd>{x.searchesLimit ? <><span className="d-num">{x.searchesToday}</span> of <span className="d-num">{x.searchesLimit}</span> today</> : 'Limit not known'}</dd>
        <dt>Proxy</dt><dd>{x.viaProxy ? 'Goes through the indexer proxy' : 'Direct'}</dd>
      </dl>

      <div className="d-actions">
        <Button kind="primary" type="submit" hint={[MOD, '↵']}>Save and test</Button>
        <Button kind="quiet" onClick={() => setRemoved(true)}>Remove</Button>
      </div>
      <TestResult phase={t.phase} text={t.text} />
    </form>
  );
}

function AddIndexer({ c }: { c: Ctx }) {
  const [picked, setPicked] = useState<Preset | 'manual' | null>(null);
  return (
    <>
      <div className="d-detail-head"><h2 className="d-h2">Add indexer</h2></div>
      {picked === null
        ? <PresetPicker idPrefix="d-add" onPick={setPicked} onManual={() => setPicked('manual')} />
        : <NewIndexerForm c={c} preset={picked} back={() => setPicked(null)} />}
    </>
  );
}

export function NewIndexerForm({ c, preset, back, idPrefix = 'd-new' }: { c: Ctx; preset: Preset | 'manual'; back: () => void; idPrefix?: string }) {
  const manual = preset === 'manual';
  const [name, setName] = useState(manual ? '' : preset.name);
  const [url, setUrl] = useState(manual ? '' : preset.url);
  const [key, setKey] = useState('');
  const [miss, setMiss] = useState('');
  const t = useTest();
  const save = () => {
    if (!key.trim()) { setMiss('Paste the API key first.'); document.getElementById(`${idPrefix}-key`)?.focus(); return; }
    setMiss('');
    t.run(() => c.state === 'error' ? { ok: false, text: errors.indexerTest } : { ok: true, text: `Added. Test search worked: 24 Sources for Dune: Part Two (2024).` }, 'Running a test search…');
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}
      onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); save(); } }}>
      <p className="d-text">{manual ? 'Any Newznab indexer works.' : <><strong>{preset.name}</strong>: the address is filled in. Only the key is needed.</>}{' '}
        <button type="button" className="d-link" onClick={back}>Pick another</button></p>
      <div className="d-fields">
        {manual && <Field id={`${idPrefix}-name`} label="Name"><input id={`${idPrefix}-name`} className="d-input" value={name} onChange={(e) => setName(e.target.value)} /></Field>}
        {manual && <Field id={`${idPrefix}-url`} label="API address" hint="Usually ends in /api"><input id={`${idPrefix}-url`} className="d-input" value={url} onChange={(e) => setUrl(e.target.value)} aria-describedby={`${idPrefix}-url-hint`} spellCheck={false} /></Field>}
        <Field id={`${idPrefix}-key`} label="API key" hint={miss || (manual ? 'On your profile page on the indexer.' : <>On your <a className="d-link" href={preset.website} target="_blank" rel="noreferrer">{preset.name} profile page</a>.</>)}>
          <input id={`${idPrefix}-key`} className="d-input" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false}
            aria-describedby={`${idPrefix}-key-hint`} aria-invalid={miss ? true : undefined} autoFocus={!manual} />
        </Field>
      </div>
      <div className="d-actions"><Button kind="primary" type="submit" hint={[MOD, '↵']}>Save and run a test search</Button></div>
      <TestResult phase={t.phase} text={t.text} />
    </form>
  );
}

export function Steps({ steps }: { steps: { text: string; link?: string }[] }) {
  return (
    <ol className="d-steps">
      {steps.map((s, i) => (
        <li key={i}>{s.text}{s.link && <> <a className="d-link" href={s.link} target="_blank" rel="noreferrer">{s.link.replace('https://', '').replace(/\/$/, '')}</a></>}</li>
      ))}
    </ol>
  );
}

export function TmdbForm({ c, idPrefix, start = '' }: { c: Ctx; idPrefix: string; start?: string }) {
  const [key, setKey] = useState(start);
  const t = useTest();
  const save = () => t.run(() => c.state === 'error' ? { ok: false, text: errors.tmdb } : key.trim() || start
    ? { ok: true, text: 'Key works.' } : { ok: false, text: 'Paste the token first.' });
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Steps steps={tmdbSteps} />
      <div className="d-fields">
        <Field id={`${idPrefix}-key`} label="API Read Access Token" hint="The long one that starts with eyJ, not the short API key.">
          <input id={`${idPrefix}-key`} className="d-input" value={key} onChange={(e) => setKey(e.target.value)} placeholder="eyJ…" autoComplete="off" spellCheck={false}
            aria-describedby={`${idPrefix}-key-hint`} aria-invalid={t.phase === 'bad' ? true : undefined} />
        </Field>
      </div>
      <div className="d-actions"><Button kind="primary" type="submit">Save and test</Button></div>
      <TestResult phase={t.phase} text={t.text} />
    </form>
  );
}

export function TvdbForm({ idPrefix }: { idPrefix: string }) {
  const [key, setKey] = useState('');
  const t = useTest();
  return (
    <form onSubmit={(e) => { e.preventDefault(); t.run(() => key.trim() ? { ok: true, text: 'Key works.' } : { ok: false, text: 'Paste the key first, or skip TVDB.' }); }}>
      <p className="d-text">Optional. With a TVDB key, KaijuFlow finds more TV releases. Films don’t need it.</p>
      <Steps steps={tvdbSteps} />
      <div className="d-fields d-fields-2">
        <Field id={`${idPrefix}-key`} label="TVDB key"><input id={`${idPrefix}-key`} className="d-input" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} /></Field>
        <Field id={`${idPrefix}-pin`} label="PIN (subscriber keys only)"><input id={`${idPrefix}-pin`} className="d-input" inputMode="numeric" autoComplete="off" /></Field>
      </div>
      <div className="d-actions"><Button kind="primary" type="submit">Save and test</Button></div>
      <TestResult phase={t.phase} text={t.text} />
    </form>
  );
}

function Tmdb({ c }: { c: Ctx }) {
  const bad = c.state === 'error', empty = c.state === 'empty';
  return (<>
    <div className="d-detail-head"><h2 className="d-h2">TMDB</h2>
      <State tone={bad ? 'bad' : empty ? 'off' : 'ok'}>{bad ? 'Key not valid' : empty ? 'Needed: not set' : 'Key works'}</State></div>
    <p className="d-text">Needed. KaijuFlow uses TMDB to turn a film or show into the titles indexers know it by.</p>
    {bad && <div className="d-callout d-tone-bad"><p>{errors.tmdb}</p></div>}
    <TmdbForm c={c} idPrefix="d-tmdb" start={bad || empty ? '' : 'eyJhbGciOiJIUzI1NiJ9…'} />
  </>);
}

function Tvdb() {
  return (<>
    <div className="d-detail-head"><h2 className="d-h2">TVDB</h2><State tone="off">Optional, not set</State></div>
    <TvdbForm idPrefix="d-tvdb" />
  </>);
}

function Proxy() {
  const [url, setUrl] = useState('http://proxy.lan:8888');
  const t = useTest();
  return (
    <form onSubmit={(e) => { e.preventDefault(); t.run(() => ({ ok: true, text: 'Saved. Digital Carnage answered through the proxy.' })); }}>
      <div className="d-detail-head"><h2 className="d-h2">Indexer proxy</h2><State tone="ok">Used by 1 indexer</State></div>
      <p className="d-text">For indexers that block your address. Turn it on per indexer; only Digital Carnage uses it now.</p>
      <div className="d-fields">
        <Field id="d-proxy-url" label="Proxy address">
          <input id="d-proxy-url" className="d-input" value={url} onChange={(e) => setUrl(e.target.value)} spellCheck={false} />
        </Field>
      </div>
      <div className="d-actions"><Button kind="primary" type="submit">Save and test</Button></div>
      <TestResult phase={t.phase} text={t.text} />
    </form>
  );
}
