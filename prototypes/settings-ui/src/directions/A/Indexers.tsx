// PROTOTYPE, throwaway. Direction A: Indexers. A sortable table; a row opens a side drawer. Title lookups and Advanced below.
import { useMemo, useRef, useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown, Plus, Search } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, presets, titleLookups, tmdbSteps, tvdbSteps } from '../../shared/fixtures';
import { Drawer, Field, PresetSearch, ResultLine, StateWord, Toggle, useFakeTest, useSlashFocus, type Level } from './ui';

type SortKey = 'name' | 'health' | 'downloads' | 'searches';
type Panel = { kind: 'indexer'; id: string } | { kind: 'add' } | { kind: 'tmdb' } | { kind: 'tvdb' } | null;

const healthLevel = (i: Indexer): Level => (i.health === 'ok' ? (i.message.includes('slow') ? 'warn' : 'ok') : i.health === 'failing' ? 'bad' : i.health === 'checking' ? 'loading' : 'off');
const healthWord = (i: Indexer) => (i.health === 'ok' ? 'Answering' : i.health === 'failing' ? 'Failing' : i.health === 'off' ? 'Off' : 'Checking…');
const healthRank = { failing: 0, checking: 1, ok: 2, off: 3 } as const;

export function IndexersPage({ state }: { state: ViewState }) {
  const [list, setList] = useState<Indexer[]>(state === 'empty' ? [] : fixtureIndexers);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'health', dir: 1 });
  const [filter, setFilter] = useState('');
  const [panel, setPanel] = useState<Panel>(null);
  const opener = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement | null>(null);
  useSlashFocus(search, panel === null && list.length > 0);

  const show = (p: Panel) => (e: React.MouseEvent | React.KeyboardEvent) => {
    opener.current = (e.currentTarget as HTMLElement).querySelector?.('button') ?? (e.currentTarget as HTMLElement);
    if ((e.currentTarget as HTMLElement).tagName === 'BUTTON') opener.current = e.currentTarget as HTMLElement;
    setPanel(p);
  };

  const rows = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const r = list.filter((i) => !f || i.name.toLowerCase().includes(f) || i.url.includes(f));
    const val = (i: Indexer) => sort.key === 'name' ? i.name.toLowerCase() : sort.key === 'health' ? healthRank[i.health]
      : sort.key === 'downloads' ? (i.downloadsLimit ? (i.downloadsToday ?? 0) / i.downloadsLimit : -1)
        : (i.searchesLimit ? (i.searchesToday ?? 0) / i.searchesLimit : -1);
    return [...r].sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir);
  }, [list, sort, filter]);

  const setEnabled = (id: string, on: boolean) => setList((l) => l.map((i) => i.id === id
    ? { ...i, enabled: on, health: on ? (i.id === 'np' ? 'ok' : i.health === 'off' ? 'ok' : i.health) : 'off', message: on ? (i.id === 'np' ? 'Answering' : i.message === 'Switched off' ? 'Answering' : i.message) : 'Switched off' }
    : i));

  const failing = list.filter((i) => i.health === 'failing');
  const selected = panel?.kind === 'indexer' ? list.find((i) => i.id === panel.id) ?? null : null;

  const Th = ({ k, children, num }: { k: SortKey; children: string; num?: boolean }) => (
    <th scope="col" className={num ? 'a-num' : undefined} aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="a-sort" onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : 1 }))}>
        {children}
        {sort.key === k ? (sort.dir === 1 ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />) : <ChevronsUpDown size={12} aria-hidden />}
      </button>
    </th>
  );

  return (
    <div className="a-content">
      <div className="a-head">
        <div className="a-head-text">
          <h1 className="a-h1">Indexers</h1>
          <p className="a-sub">
            {state === 'loading' ? 'Checking each indexer…'
              : list.length === 0 ? 'No indexers yet. Add one to start finding Sources.'
                : `${list.filter((i) => i.enabled).length} on. ${failing.length ? `${failing.length} failing: ${failing.map((i) => i.name).join(', ')}.` : 'All answering.'}`}
          </p>
        </div>
        <div className="a-head-actions">
          <button type="button" className="a-btn primary" onClick={show({ kind: 'add' })}><Plus size={14} aria-hidden />Add indexer</button>
        </div>
      </div>

      {state === 'loading' ? (
        <p className="a-meta" role="status"><StateWord level="loading">Loading indexers…</StateWord></p>
      ) : list.length === 0 ? (
        <div className="a-table-wrap" style={{ padding: 16 }}>
          <p style={{ margin: '0 0 12px' }}>KaijuFlow searches your indexers for Sources. Pick yours from the list of {presets.length} known indexers, or enter one by hand.</p>
          <button type="button" className="a-btn primary" onClick={show({ kind: 'add' })}><Plus size={14} aria-hidden />Add indexer</button>
        </div>
      ) : (
        <section className="a-section" aria-label="Your indexers">
          <div className="a-search">
            <Search size={14} aria-hidden />
            <input ref={search} className="a-input" type="search" aria-label="Filter indexers" placeholder="Filter by name"
              value={filter} onChange={(e) => setFilter(e.target.value)} />
            <kbd className="a-kbd" aria-hidden>/</kbd>
          </div>
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr>
                  <Th k="name">Name</Th>
                  <Th k="health">State</Th>
                  <Th k="downloads" num>Downloads today</Th>
                  <Th k="searches" num>Searches today</Th>
                  <th scope="col">Searched by</th>
                  <th scope="col">On</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => {
                  const lvl = healthLevel(i);
                  return (
                    <tr key={i.id} className={`a-clickable ${i.health === 'failing' ? 'a-row-bad' : ''} ${!i.enabled ? 'a-row-off' : ''}`}
                      onClick={(e) => { if ((e.target as HTMLElement).closest('button,label,a')) return; show({ kind: 'indexer', id: i.id })(e); }}>
                      <td style={{ maxWidth: 260 }}>
                        <button type="button" className="a-linkbtn" onClick={show({ kind: 'indexer', id: i.id })}>{i.name}</button>
                        <span className="a-msg" style={{ color: 'var(--a-text-muted)' }}>{new URL(i.url).hostname}{i.viaProxy ? ', through the proxy' : ''}</span>
                      </td>
                      <td>
                        <StateWord level={lvl}>{healthWord(i)}</StateWord>
                        {i.health !== 'off' && <span className="a-msg">{i.health === 'failing' ? i.message : i.message !== 'Answering' ? i.message.replace('Answering, ', '') : `Checked ${i.lastCheck}`}</span>}
                        {i.health === 'failing' && (
                          <div style={{ marginTop: 8 }}>
                            <button type="button" className="a-btn primary" onClick={show({ kind: 'indexer', id: i.id })}>Fix API key</button>
                          </div>
                        )}
                      </td>
                      <td className={`a-num ${i.downloadsToday === undefined ? 'a-phone-hide' : ''}`} data-label="Downloads today"><Usage used={i.downloadsToday} limit={i.downloadsLimit} /></td>
                      <td className={`a-num ${i.searchesToday === undefined ? 'a-phone-hide' : ''}`} data-label="Searches today"><Usage used={i.searchesToday} limit={i.searchesLimit} /></td>
                      <td data-label="Searched by"><span className="a-tags">{i.idSearch.map((t) => <span key={t} className="a-tag">{t}</span>)}</span></td>
                      <td className="a-cell-toggle"><Toggle label={`${i.name} on`} hideLabel checked={i.enabled} onChange={(v) => setEnabled(i.id, v)} /><span className="a-phone-only" aria-hidden>{i.enabled ? 'On' : 'Off'}</span></td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td colSpan={6} className="a-muted">No indexer matches “{filter}”.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="a-section" aria-labelledby="a-lookups">
        <div className="a-section-head">
          <h2 className="a-h2" id="a-lookups">Title lookups</h2>
          <span className="a-meta">Turn a title into the IDs indexers search by.</span>
        </div>
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              <tr>
                <td className="a-name" style={{ width: 168 }}>TMDB <span className="a-muted" style={{ fontWeight: 400 }}>(required)</span></td>
                <td>{state === 'empty' ? <StateWord level="bad">No key yet: searches cannot run</StateWord>
                  : state === 'error' ? <><StateWord level="bad">Key rejected</StateWord><span className="a-msg" style={{ color: 'var(--a-danger)' }}>{errors.tmdb}</span></>
                    : <StateWord level="ok">{titleLookups.tmdb.message}</StateWord>}</td>
                <td className="a-cell-action"><button type="button" className={`a-btn ${state === 'empty' || state === 'error' ? 'primary' : ''}`} onClick={show({ kind: 'tmdb' })}>{state === 'empty' ? 'Add key' : 'Change key'}</button></td>
              </tr>
              <tr>
                <td className="a-name">TVDB <span className="a-muted" style={{ fontWeight: 400 }}>(optional)</span></td>
                <td><StateWord level="off">Not set</StateWord><span className="a-msg">Optional: finds more TV releases.</span></td>
                <td className="a-cell-action"><button type="button" className="a-btn" onClick={show({ kind: 'tvdb' })}>Add key</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <Collapsible.Root className="a-section">
        <Collapsible.Trigger className="a-disclosure"><ChevronRight size={16} aria-hidden />Advanced</Collapsible.Trigger>
        <Collapsible.Panel className="a-panel"><ProxyForm /></Collapsible.Panel>
      </Collapsible.Root>

      <Drawer open={panel !== null} onClose={() => setPanel(null)} returnTo={opener}
        title={panel?.kind === 'add' ? 'Add indexer' : panel?.kind === 'tmdb' ? 'TMDB key' : panel?.kind === 'tvdb' ? 'TVDB key (optional)' : selected?.name ?? ''}>
        {panel?.kind === 'indexer' && selected && <IndexerDetail key={selected.id} i={selected} state={state} onEnabled={(v) => setEnabled(selected.id, v)}
          onFixed={() => setList((l) => l.map((x) => x.id === selected.id ? { ...x, health: 'ok', message: 'Answering', lastCheck: 'just now' } : x))}
          onRemove={() => { setList((l) => l.filter((x) => x.id !== selected.id)); setPanel(null); }} />}
        {panel?.kind === 'add' && <AddIndexer state={state} onAdd={(i) => { setList((l) => [...l, i]); setPanel(null); }} />}
        {panel?.kind === 'tmdb' && <KeyForm which="tmdb" state={state} />}
        {panel?.kind === 'tvdb' && <KeyForm which="tvdb" state={state} />}
      </Drawer>
    </div>
  );
}

function Usage({ used, limit }: { used?: number; limit?: number }) {
  if (used === undefined) return <span className="a-muted">–</span>;
  if (!limit) return <span>{used}</span>;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  return (
    <span className="a-meter">
      <span>{used} <span className="a-muted">of {limit}</span></span>
      <span className={`a-meter-bar ${pct >= 80 ? 'a-hi' : ''}`} aria-hidden><span style={{ width: `${pct}%` }} /></span>
    </span>
  );
}

function IndexerDetail({ i, state, onEnabled, onFixed, onRemove }: { i: Indexer; state: ViewState; onEnabled: (v: boolean) => void; onFixed: () => void; onRemove: () => void }) {
  const test = useFakeTest();
  const keyRef = useRef<HTMLInputElement | null>(null);
  const [key, setKey] = useState(i.health === 'failing' ? '' : '••••••••••••••••');
  const [proxy, setProxy] = useState(!!i.viaProxy);
  const failing = i.health === 'failing';
  return (
    <>
      {failing && <div className="a-callout" role="alert"><StateWord level="bad">{i.message}</StateWord></div>}
      <p style={{ margin: 0 }}>{failing ? 'Copy the API key again from your profile page on the indexer and paste it here.' : i.message === 'Answering' ? `Answering. Checked ${i.lastCheck}.` : `${i.message}.`}</p>
      <form className="a-section" style={{ gap: 12 }} onSubmit={(e) => {
        e.preventDefault();
        test.run(state === 'error' ? { level: 'bad', text: errors.indexerTest } : { level: 'ok', text: 'Saved. Test search answered.' }, 'Saving and running a test search…');
        if (state !== 'error') window.setTimeout(onFixed, 600);
      }}>
        <Field id="a-ix-url" label="Address"><input id="a-ix-url" className="a-input" defaultValue={i.url} /></Field>
        <Field id="a-ix-key" label="API key" error={failing && !test.result ? 'The indexer rejected this key.' : undefined}>
          <input id="a-ix-key" ref={keyRef} autoFocus={failing} className="a-input" value={key} onChange={(e) => setKey(e.target.value)}
            aria-invalid={failing && !test.result ? true : undefined} aria-describedby={failing ? 'a-ix-key-err' : undefined} placeholder="Paste your API key" autoComplete="off" />
        </Field>
        <Toggle label="Use the indexer proxy" checked={proxy} onChange={setProxy} />
        <div className="a-actions"><button type="submit" className="a-btn primary">Save and test</button><ResultLine result={test.result} /></div>
      </form>
      <dl className="a-dl">
        <dt>Last check</dt><dd>{i.lastCheck}</dd>
        <dt>Downloads today</dt><dd>{i.downloadsToday ?? 'Not reported'}{i.downloadsLimit ? ` of ${i.downloadsLimit}` : ''}</dd>
        <dt>Searches today</dt><dd>{i.searchesToday ?? 'Not reported'}{i.searchesLimit ? ` of ${i.searchesLimit}` : ''}</dd>
        <dt>Searched by</dt><dd>{i.idSearch.join(', ')}</dd>
      </dl>
      <div className="a-actions" style={{ borderTop: '1px solid var(--a-border)', paddingTop: 16 }}>
        <Toggle label="On" checked={i.enabled} onChange={onEnabled} />
        <button type="button" className="a-btn danger" style={{ marginLeft: 'auto' }} onClick={onRemove}>Remove indexer</button>
      </div>
    </>
  );
}

export function AddIndexer({ state, onAdd }: { state: ViewState; onAdd: (i: Indexer) => void }) {
  const [picked, setPicked] = useState<Preset | null>(null);
  const [manual, setManual] = useState(false);
  const test = useFakeTest();
  const searchRef = useRef<HTMLInputElement | null>(null);
  const keyRef = useRef<HTMLInputElement | null>(null);
  useSlashFocus(searchRef, !picked && !manual);
  const pick = (p: Preset) => { setPicked(p); window.setTimeout(() => keyRef.current?.focus(), 0); };

  if (!picked && !manual) {
    return (
      <>
        <PresetSearch presets={presets} onPick={pick} inputRef={searchRef} />
        <p style={{ margin: 0 }}><span className="a-or">Not in the list? </span>
          <button type="button" className="a-btn quiet" onClick={() => setManual(true)}>Enter manually</button></p>
      </>
    );
  }
  return (
    <form className="a-section" style={{ gap: 12 }} onSubmit={(e) => {
      e.preventDefault();
      const name = picked?.name ?? ((document.getElementById('a-add-name') as HTMLInputElement)?.value || 'New indexer');
      const url = picked?.url ?? ((document.getElementById('a-add-url') as HTMLInputElement)?.value || 'https://example.invalid/api');
      if (state === 'error') { test.run({ level: 'bad', text: errors.indexerTest }, 'Adding and running a test search…'); return; }
      test.run({ level: 'ok', text: 'Added. Test search answered.' }, 'Adding and running a test search…');
      window.setTimeout(() => onAdd({ id: name, name, url, health: 'ok', message: 'Answering', lastCheck: 'just now', idSearch: ['IMDb'], enabled: true }), 1200);
    }}>
      {picked ? (
        <dl className="a-dl"><dt>Indexer</dt><dd><strong>{picked.name}</strong></dd><dt>Address</dt><dd>{picked.url}</dd></dl>
      ) : (
        <>
          <Field id="a-add-name" label="Name"><input id="a-add-name" className="a-input" autoFocus /></Field>
          <Field id="a-add-url" label="API address" hint="Usually ends in /api"><input id="a-add-url" className="a-input" placeholder="https://" inputMode="url" /></Field>
        </>
      )}
      <Field id="a-add-key" label="API key" hint={picked ? <>Find it on your <a className="a-link" href={picked.website} target="_blank" rel="noreferrer">{picked.name} profile page</a>.</> : 'On the indexer’s profile or API page.'}>
        <input id="a-add-key" ref={keyRef} className="a-input" placeholder="Paste your API key" autoComplete="off" />
      </Field>
      <div className="a-actions">
        <button type="submit" className="a-btn primary">Add and test</button>
        <button type="button" className="a-btn" onClick={() => { setPicked(null); setManual(false); test.setResult(null); }}>Choose another</button>
        <ResultLine result={test.result} />
      </div>
    </form>
  );
}

export function KeyForm({ which, state }: { which: 'tmdb' | 'tvdb'; state: ViewState }) {
  const test = useFakeTest();
  const steps = which === 'tmdb' ? tmdbSteps : tvdbSteps;
  return (
    <>
      <ol className="a-walk">
        {steps.map((s) => <li key={s.text}>{s.link ? <a className="a-link" href={s.link} target="_blank" rel="noreferrer">{s.text}</a> : s.text}</li>)}
      </ol>
      <form className="a-section" style={{ gap: 12 }} onSubmit={(e) => {
        e.preventDefault();
        test.run(which === 'tmdb' && state === 'error' ? { level: 'bad', text: errors.tmdb } : { level: 'ok', text: 'Saved. Key works' });
      }}>
        <Field id={`a-${which}-key`} label={which === 'tmdb' ? 'API Read Access Token' : 'API key'}>
          <input id={`a-${which}-key`} className="a-input" placeholder={which === 'tmdb' ? 'eyJ…' : 'Paste your key'} autoComplete="off" />
        </Field>
        {which === 'tvdb' && (
          <Field id="a-tvdb-pin" label="PIN" hint="Only for subscriber keys. Leave empty otherwise.">
            <input id="a-tvdb-pin" className="a-input short" inputMode="numeric" autoComplete="off" />
          </Field>
        )}
        <div className="a-actions"><button type="submit" className="a-btn primary">Save and test</button><ResultLine result={test.result} /></div>
      </form>
    </>
  );
}

function ProxyForm() {
  const test = useFakeTest();
  return (
    <form onSubmit={(e) => { e.preventDefault(); test.run({ level: 'ok', text: 'Saved. The proxy answered.' }); }}>
      <p className="a-meta" style={{ margin: '0 0 8px', maxWidth: '72ch' }}>Send searches for chosen indexers through an HTTP proxy, for indexers that block your server’s address. Turn it on per indexer.</p>
      <Field id="a-proxy" label="Indexer proxy" hint="Used by: Digital Carnage Usenet Indexer Community Edition">
        <input id="a-proxy" className="a-input" placeholder="http://host:port" />
      </Field>
      <div className="a-actions"><button type="submit" className="a-btn">Save and test</button><ResultLine result={test.result} /></div>
    </form>
  );
}
