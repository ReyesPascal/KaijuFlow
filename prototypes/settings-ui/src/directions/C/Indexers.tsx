// PROTOTYPE, throwaway. Direction C: Indexers. A headed list, edited in place; Title lookups below; proxy under Advanced.
import { useRef, useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronRight } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { errors, indexers as fixtureIndexers, titleLookups, tvdbSteps } from '../../shared/fixtures';
import { escCloses, OnSwitch, PresetFinder, SaveButton, SaveResult, Tag, useFakeSave, useSlashFocus } from './ui';

const n = (x: number) => x.toLocaleString('en-US');

export function Indexers({ state }: { state: ViewState }) {
  const [list, setList] = useState<Indexer[]>(state === 'empty' ? [] : fixtureIndexers);
  const [adding, setAdding] = useState(state === 'empty');
  const addBtn = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useSlashFocus(search, () => setAdding(true));
  const loading = state === 'loading';

  const on = list.filter((i) => i.enabled).length;
  const failing = list.filter((i) => i.enabled && i.health === 'failing');
  const lead = loading ? 'Checking each indexer…'
    : list.length === 0 ? 'No indexers yet. KaijuFlow needs at least one to find Sources.'
    : `${on} of ${list.length} on. ${failing.length ? `${failing.map((i) => i.name).join(', ')} is failing.` : 'All of them answer.'}`;

  return (
    <>
      <h1 className="c-lead">Indexers</h1>
      <p className="c-lead-after" role="status">{lead}</p>

      <div className="c-row-actions">
        {!adding && (
          <button ref={addBtn} type="button" className="c-btn c-btn-secondary" onClick={() => { setAdding(true); setTimeout(() => search.current?.focus(), 0); }}>
            Add indexer
          </button>
        )}
      </div>
      {adding && (
        <AddIndexer state={state} searchRef={search} back={addBtn} canClose={list.length > 0}
          onClose={() => setAdding(false)}
          onAdded={(i) => { setList((l) => [...l, i]); }} />
      )}

      {list.length > 0 && (
        <ul className="c-list" style={{ marginTop: 32 }} aria-label="Your indexers">
          {list.map((i) => (
            <IndexerItem key={i.id} ix={i} state={state}
              onChange={(next) => setList((l) => l.map((x) => (x.id === next.id ? next : x)))} />
          ))}
        </ul>
      )}

      <TitleLookups state={state} />

      <Collapsible.Root>
        <h2 className="c-h2" style={{ marginBottom: 0 }}>
          <Collapsible.Trigger className="c-disclosure"><ChevronRight size={20} aria-hidden /> Advanced</Collapsible.Trigger>
        </h2>
        <Collapsible.Panel>
          <Proxy list={list} />
        </Collapsible.Panel>
      </Collapsible.Root>
    </>
  );
}

function healthTag(i: Indexer, loading: boolean) {
  if (loading) return <Tag>Checking…</Tag>;
  if (!i.enabled || i.health === 'off') return <Tag>Off</Tag>;
  if (i.health === 'failing') return <Tag tone="bad">Failing</Tag>;
  if (i.health === 'checking') return <Tag>Checking…</Tag>;
  return <Tag tone="ok">Answering</Tag>;
}

function IndexerItem({ ix, state, onChange }: { ix: Indexer; state: ViewState; onChange: (i: Indexer) => void }) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState('');
  const editBtn = useRef<HTMLButtonElement>(null);
  const loading = state === 'loading';
  const labelId = `c-ix-${ix.id}`;
  const failing = ix.enabled && ix.health === 'failing';

  return (
    <li className="c-item">
      <div className="c-item-head">
        <div className="c-item-title">
          <h2 className="c-h3" id={labelId}>{ix.name}</h2>
          {healthTag(ix, loading)}
        </div>
        <div className="c-switch-wrap">
          <span className="c-muted c-small" role="status" aria-live="polite">{saved}</span>
          <span className="c-small" aria-hidden>{ix.enabled ? 'On' : 'Off'}</span>
          <OnSwitch checked={ix.enabled} labelledBy={labelId}
            onChange={(v) => { onChange({ ...ix, enabled: v, health: v ? (ix.health === 'off' ? 'ok' : ix.health) : ix.health }); setSaved(v ? 'Switched on' : 'Switched off'); }} />
        </div>
      </div>

      {!loading && failing && (
        <div className="c-problem">
          <strong>{ix.message}.</strong> Copy the API key again from your NZBGeek profile page and paste it here.
        </div>
      )}
      {!loading && !failing && ix.message && ix.message !== 'Answering' && ix.enabled && (
        <p className="c-p c-small" style={{ marginTop: 8 }}>{ix.message}</p>
      )}

      {!loading && ix.enabled && (
        <dl className="c-facts">
          {ix.downloadsLimit !== undefined && <><dt>Downloads today</dt><dd>{n(ix.downloadsToday ?? 0)} of {n(ix.downloadsLimit)}</dd></>}
          {ix.searchesLimit !== undefined && <><dt>Searches today</dt><dd>{n(ix.searchesToday ?? 0)} of {n(ix.searchesLimit)}</dd></>}
          {ix.downloadsLimit === undefined && ix.searchesLimit === undefined && <><dt>Daily limits</dt><dd>Not known until it answers</dd></>}
          <dt>Searched by</dt><dd>{ix.idSearch.join(', ')}</dd>
          <dt>Last checked</dt><dd>{ix.lastCheck}</dd>
          {ix.viaProxy && <><dt>Connection</dt><dd>Through the indexer proxy</dd></>}
        </dl>
      )}

      {!loading && !editing && (
        <div className="c-row-actions" style={{ marginTop: 12 }}>
          <button ref={editBtn} type="button" className={failing ? 'c-btn c-btn-primary' : 'c-linkbtn'} onClick={() => setEditing(true)}>
            {failing ? 'Change API key' : <>Edit<span className="c-sr"> {ix.name}</span></>}
          </button>
        </div>
      )}
      {editing && (
        <EditIndexer ix={ix} state={state} focusKey={failing}
          onClose={() => { setEditing(false); setTimeout(() => editBtn.current?.focus(), 0); }}
          onOk={() => onChange({ ...ix, health: 'ok', message: 'Answering' })} back={editBtn} />
      )}
    </li>
  );
}

function EditIndexer({ ix, state, onClose, onOk, back, focusKey }: {
  ix: Indexer; state: ViewState; onClose: () => void; onOk: () => void; back: React.RefObject<HTMLButtonElement | null>; focusKey: boolean;
}) {
  const [s, run] = useFakeSave();
  const id = `c-edit-${ix.id}`;
  return (
    <form className="c-edit" aria-label={`Edit ${ix.name}`} onKeyDown={escCloses(onClose, back)}
      onSubmit={(e) => { e.preventDefault(); run(() => state === 'error' ? { phase: 'bad', text: errors.indexerTest } : (onOk(), { phase: 'ok', text: 'The test search answered.' })); }}>
      <div className="c-field">
        <label className="c-label" htmlFor={`${id}-url`}>Address</label>
        <input id={`${id}-url`} className="c-input" defaultValue={ix.url} />
      </div>
      <div className="c-field">
        <label className="c-label" htmlFor={`${id}-key`}>API key</label>
        <span className="c-hint" id={`${id}-key-hint`}>On your profile page at the indexer’s website.</span>
        <input id={`${id}-key`} className="c-input c-input-mid" type="password" autoComplete="off" autoFocus={focusKey}
          defaultValue={focusKey ? '' : 'saved-key-hidden'} aria-describedby={`${id}-key-hint`} aria-invalid={s.phase === 'bad'} />
      </div>
      <div className="c-row-actions">
        <SaveButton s={s}>Save and test</SaveButton>
        <button type="button" className="c-linkbtn" onClick={onClose}>{s.phase === 'ok' ? 'Close' : 'Cancel'}</button>
      </div>
      <SaveResult s={s} okTitle="Saved." />
    </form>
  );
}

function AddIndexer({ state, searchRef, back, onClose, onAdded, canClose }: {
  state: ViewState; searchRef: React.RefObject<HTMLInputElement | null>; back: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void; onAdded: (i: Indexer) => void; canClose: boolean;
}) {
  const [pick, setPick] = useState<Preset | 'manual' | null>(null);
  const [s, run] = useFakeSave();
  const name = pick === 'manual' ? 'the indexer' : pick?.name;
  return (
    <section className="c-edit" aria-labelledby="c-add-h" onKeyDown={canClose ? escCloses(onClose, back) : undefined} style={{ marginTop: 24 }}>
      <h2 className="c-h3" id="c-add-h" style={{ marginBottom: 12 }}>Add indexer</h2>
      {!pick && <PresetFinder id="c-add-search" inputRef={searchRef} onPick={setPick} onManual={() => setPick('manual')} />}
      {pick && (
        <form onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          run(() => {
            if (state === 'error') return { phase: 'bad', text: errors.indexerTest };
            const nm = pick === 'manual' ? String(f.get('name') || 'New indexer') : pick.name;
            onAdded({ id: `new-${Date.now()}`, name: nm, url: pick === 'manual' ? String(f.get('url')) : pick.url, health: 'ok', message: 'Answering',
              lastCheck: 'just now', idSearch: ['IMDb'], enabled: true });
            return { phase: 'ok', text: `The test search answered. ${nm} is in your list.` };
          });
        }}>
          {pick === 'manual' ? (
            <>
              <div className="c-field">
                <label className="c-label" htmlFor="c-add-name">Name</label>
                <input id="c-add-name" name="name" className="c-input c-input-mid" autoFocus />
              </div>
              <div className="c-field">
                <label className="c-label" htmlFor="c-add-url">Address</label>
                <span className="c-hint" id="c-add-url-hint">The indexer’s API address, usually ending in /api.</span>
                <input id="c-add-url" name="url" className="c-input" aria-describedby="c-add-url-hint" />
              </div>
            </>
          ) : (
            <p className="c-chosen">
              <strong>{pick.name}</strong>
              <span className="c-muted c-small">{pick.url}</span>
              <button type="button" className="c-linkbtn" onClick={() => setPick(null)}>Choose another</button>
            </p>
          )}
          <div className="c-field">
            <label className="c-label" htmlFor="c-add-key">API key</label>
            <span className="c-hint" id="c-add-key-hint">
              {pick !== 'manual'
                ? <>On your <a href={pick.website} target="_blank" rel="noreferrer">{pick.name} profile page<span className="c-sr"> (opens in a new tab)</span></a>.</>
                : <>On your profile page at the indexer’s website.</>}
            </span>
            <input id="c-add-key" name="key" className="c-input c-input-mid" autoComplete="off" autoFocus={pick !== 'manual'}
              aria-describedby="c-add-key-hint" aria-invalid={s.phase === 'bad'} />
          </div>
          <div className="c-row-actions">
            <SaveButton s={s} primary>Add and test {name}</SaveButton>
            {canClose && <button type="button" className="c-linkbtn" onClick={onClose}>{s.phase === 'ok' ? 'Close' : 'Cancel'}</button>}
          </div>
          <SaveResult s={s} okTitle="Added." />
        </form>
      )}
      {!pick && canClose && <button type="button" className="c-linkbtn" onClick={onClose}>Cancel</button>}
    </section>
  );
}

function TitleLookups({ state }: { state: ViewState }) {
  const [tmdbOpen, setTmdbOpen] = useState(false);
  const [tvdbOpen, setTvdbOpen] = useState(false);
  const tmdbBtn = useRef<HTMLButtonElement>(null);
  const tvdbBtn = useRef<HTMLButtonElement>(null);
  const [tm, runTm] = useFakeSave();
  const [tv, runTv] = useFakeSave();
  const loading = state === 'loading';
  const err = state === 'error';
  const empty = state === 'empty';
  const tmdbOk = tm.phase === 'ok' || (!err && !empty && tm.phase !== 'bad');

  return (
    <>
      <h2 className="c-h2">Title lookups</h2>
      <p className="c-section-intro">KaijuFlow uses these to turn a title into the names and numbers indexers search by.</p>
      <dl className="c-summary">
        <div className="c-summary-row">
          <dt>TMDB key</dt>
          <dd>
            <div className="c-value-line">
              {loading ? <Tag>Checking…</Tag> : tmdbOk ? <Tag tone="ok">{titleLookups.tmdb.message}</Tag> : empty ? <Tag tone="warn">Needed</Tag> : <Tag tone="bad">Rejected</Tag>}
            </div>
            {err && tm.phase !== 'ok' && <div className="c-small" style={{ marginTop: 4 }}>{errors.tmdb}</div>}
            {empty && <div className="c-muted c-small" style={{ marginTop: 4 }}>Required. Setup walks you through getting one.</div>}
          </dd>
          <dd className="c-act">
            {!loading && !tmdbOpen && <button ref={tmdbBtn} type="button" className="c-linkbtn" onClick={() => setTmdbOpen(true)}>{empty ? 'Add key' : 'Change key'}<span className="c-sr"> for TMDB</span></button>}
          </dd>
        {tmdbOpen && (<dd className="c-full">
          <form className="c-edit" style={{ margin: '8px 0 0' }} aria-label="TMDB key" onKeyDown={escCloses(() => setTmdbOpen(false), tmdbBtn)}
            onSubmit={(e) => { e.preventDefault(); runTm(() => err ? { phase: 'bad', text: errors.tmdb } : { phase: 'ok', text: titleLookups.tmdb.message + '.' }); }}>
            <div className="c-field">
              <label className="c-label" htmlFor="c-tmdb-key">API Read Access Token</label>
              <span className="c-hint" id="c-tmdb-hint">The long one that starts with eyJ, from themoviedb.org, Settings, API.</span>
              <input id="c-tmdb-key" className="c-input" autoFocus autoComplete="off" aria-describedby="c-tmdb-hint" aria-invalid={tm.phase === 'bad'} />
            </div>
            <div className="c-row-actions">
              <SaveButton s={tm}>Save and test</SaveButton>
              <button type="button" className="c-linkbtn" onClick={() => { setTmdbOpen(false); setTimeout(() => tmdbBtn.current?.focus(), 0); }}>Cancel</button>
            </div>
            <SaveResult s={tm} okTitle="Saved." />
          </form>
        </dd>)}
        </div>
        <div className="c-summary-row">
          <dt>TVDB key</dt>
          <dd>
            <div className="c-value-line">{loading ? <Tag>Checking…</Tag> : tv.phase === 'ok' ? <Tag tone="ok">Key works</Tag> : <><Tag>Not set</Tag><span className="c-muted c-small">Optional</span></>}</div>
            <div className="c-muted c-small" style={{ marginTop: 4 }}>Finds more TV releases.</div>
          </dd>
          <dd className="c-act">
            {!loading && !tvdbOpen && <button ref={tvdbBtn} type="button" className="c-linkbtn" onClick={() => setTvdbOpen(true)}>Add key<span className="c-sr"> for TVDB</span></button>}
          </dd>
        {tvdbOpen && (<dd className="c-full">
          <form className="c-edit" style={{ margin: '8px 0 0' }} aria-label="TVDB key" onKeyDown={escCloses(() => setTvdbOpen(false), tvdbBtn)}
            onSubmit={(e) => { e.preventDefault(); runTv(() => ({ phase: 'ok', text: 'Key works.' })); }}>
            <ol className="c-steps">
              {tvdbSteps.map((st) => (
                <li key={st.text}>{st.link ? <a href={st.link} target="_blank" rel="noreferrer">{st.text}<span className="c-sr"> (opens in a new tab)</span></a> : st.text}</li>
              ))}
            </ol>
            <div className="c-field-row">
              <div className="c-field">
                <label className="c-label" htmlFor="c-tvdb-key">Key</label>
                <input id="c-tvdb-key" className="c-input" autoFocus autoComplete="off" />
              </div>
              <div className="c-field c-field-narrow">
                <label className="c-label" htmlFor="c-tvdb-pin">PIN</label>
                <input id="c-tvdb-pin" className="c-input" inputMode="numeric" autoComplete="off" aria-describedby="c-tvdb-pin-hint" />
              </div>
            </div>
            <span className="c-hint" id="c-tvdb-pin-hint" style={{ marginTop: -12 }}>PIN only for a subscriber key.</span>
            <div className="c-row-actions">
              <SaveButton s={tv}>Save and test</SaveButton>
              <button type="button" className="c-linkbtn" onClick={() => { setTvdbOpen(false); setTimeout(() => tvdbBtn.current?.focus(), 0); }}>Cancel</button>
            </div>
            <SaveResult s={tv} okTitle="Saved." />
          </form>
        </dd>)}
        </div>
      </dl>
    </>
  );
}

function Proxy({ list }: { list: Indexer[] }) {
  const [s, run] = useFakeSave();
  return (
    <form style={{ padding: '8px 0 0 26px' }} onSubmit={(e) => { e.preventDefault(); run(() => ({ phase: 'ok', text: 'The proxy answered.' })); }}>
      <h3 className="c-h3">Indexer proxy</h3>
      <p className="c-p c-muted" style={{ marginTop: 4 }}>Sends chosen indexers’ searches and downloads through a proxy, for an indexer that refuses your own connection.</p>
      <div className="c-field">
        <label className="c-label" htmlFor="c-proxy-url">Proxy address</label>
        <input id="c-proxy-url" className="c-input c-input-mid" placeholder="http://host:port" autoComplete="off" />
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 8px' }}>
        <legend className="c-label">Use it for</legend>
        {list.map((i) => (
          <label className="c-check" key={i.id}><input type="checkbox" defaultChecked={!!i.viaProxy} /> {i.name}</label>
        ))}
        {list.length === 0 && <p className="c-p c-muted">No indexers yet.</p>}
      </fieldset>
      <div className="c-row-actions" style={{ marginTop: 0 }}><SaveButton s={s}>Save and test</SaveButton></div>
      <SaveResult s={s} okTitle="Saved." />
    </form>
  );
}
