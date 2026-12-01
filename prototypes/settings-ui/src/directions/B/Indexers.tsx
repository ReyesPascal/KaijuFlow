// PROTOTYPE, throwaway. Direction B: Indexers. Grouped rows; "Add indexer" row opens a sheet with the preset search.
import { useEffect, useRef, useState } from 'react';
import { Collapsible } from '@base-ui/react/collapsible';
import { Plus, ChevronRight } from 'lucide-react';
import type { Indexer, Preset, ViewState } from '../../shared/types';
import { indexers as all, titleLookups, errors } from '../../shared/fixtures';
import { Group, Result, Row, Sheet, SheetClose, State, Switch, useFakeTest } from './ui';
import { IndexerKeyForm, PresetSearch } from './Presets';

const host = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

function health(ix: Indexer, on: boolean) {
  if (!on) return <State tone="off">Switched off</State>;
  if (ix.health === 'failing') return <State tone="bad">Failing</State>;
  if (ix.health === 'checking') return <State tone="wait">Checking…</State>;
  return <State tone={ix.message.includes('slow') ? 'warn' : 'ok'} wrap>{ix.message}</State>;
}

function Usage({ ix }: { ix: Indexer }) {
  const lines: [string, number, number | undefined][] = [];
  if (ix.downloadsToday !== undefined) lines.push(['downloads', ix.downloadsToday, ix.downloadsLimit]);
  if (ix.searchesToday !== undefined) lines.push(['searches', ix.searchesToday, ix.searchesLimit]);
  if (!lines.length) return <span className="b-usage">No limits reported</span>;
  return (
    <span className="b-usage">
      {lines.map(([what, n, max]) => (
        <span key={what}>
          <span className="num">{n}{max ? ` of ${max}` : ''}</span> {what}
          {max ? <span className="b-bar" aria-hidden style={{ marginTop: 2 }}><span style={{ width: `${Math.min(100, (n / max) * 100)}%` }} /></span> : null}
        </span>
      ))}
    </span>
  );
}

export function IndexersPage({ state }: { state: ViewState }) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(all.map((i) => [i.id, i.enabled])));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Indexer | null>(null);
  const [picked, setPicked] = useState<Preset | 'manual' | null>(null);
  const [proxy, setProxy] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const list = state === 'empty' ? [] : all;

  // "/" opens Add indexer with the search focused.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '/' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
      e.preventDefault();
      if (!adding) { setPicked(null); setAdding(true); } else searchRef.current?.focus();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [adding]);

  return (
    <div className="b-col">
      <header className="b-head">
        <h1 className="b-h1">Indexers</h1>
        <p className="b-sub">Kaiju Search asks these for Sources. Switching one off takes effect at once.</p>
      </header>

      <section className="b-section" aria-labelledby="ix-h">
        <h2 className="b-gtitle" id="ix-h">Your indexers</h2>
        {list.length > 0 && state !== 'loading' && (
          <div className="b-ix b-ix-head" aria-hidden>
            <span>Name</span><span>Health</span><span>Used today</span><span>On</span>
          </div>
        )}
        <ul className="b-group">
          {state === 'loading' && all.map((ix) => (
            <li key={ix.id}><Row label={ix.name} value={<State tone="wait">Checking…</State>} /></li>
          ))}
          {state !== 'loading' && list.map((ix) => (
            <li key={ix.id}>
              <div className="b-row top">
                <div className="b-ix">
                  <div>
                    <button type="button" className="text-left font-medium hover:underline underline-offset-2 rounded-sm" onClick={() => setEditing(ix)}>
                      <span className="name">{ix.name}</span>
                    </button>
                    <span className="host block">{host(ix.url)}</span>
                    <span className="host block">Asked by {ix.idSearch.join(', ')}{ix.viaProxy ? '; through the proxy' : ''}</span>
                  </div>
                  <div className="c-health">
                    {health(ix, on[ix.id])}
                    <span className="host block mt-0.5">Checked {ix.lastCheck}</span>
                  </div>
                  <div className="c-use"><Usage ix={ix} /></div>
                  <div className="c-switch">
                    <Switch checked={on[ix.id]} onChange={(v) => setOn({ ...on, [ix.id]: v })} label={`${ix.name} switched on`} />
                  </div>
                </div>
              </div>
              {ix.health === 'failing' && on[ix.id] && (
                <div className="b-note bad">
                  <p><strong>{ix.message}.</strong> Searches skip {ix.name} until this is fixed. Copy the API key again from its profile page.</p>
                  <button type="button" className="b-btn" onClick={() => setEditing(ix)}>Update API key</button>
                </div>
              )}
            </li>
          ))}
          {state === 'empty' && (
            <li><Row label="No indexers yet" detail="Add one to start finding Sources. Most people start with one or two." /></li>
          )}
          <li>
            <button ref={addRef} type="button" className="b-row add" onClick={() => { setPicked(null); setAdding(true); }}>
              <Plus aria-hidden /> <span className="flex-1">Add indexer</span>
              <kbd className="b-kbd text-[13px] font-normal text-[var(--b-text-muted)] border border-[var(--b-border)] rounded px-1.5" aria-label="Shortcut: slash">/</kbd>
            </button>
          </li>
        </ul>
      </section>

      <Group title="Title lookups" id="tl" foot="Kaiju Search turns a title into the IDs indexers understand. TMDB is needed; TVDB finds more TV releases.">
        <Row label="TMDB" detail="Needed"
          value={state === 'error' ? <State tone="bad">Key not valid</State> : state === 'empty' ? <><State tone="off">Not set</State><button type="button" className="b-btn primary">Add key</button></> : <><State tone="ok">{titleLookups.tmdb.message}</State><button type="button" className="b-btn">Change key</button></>} stack />
        {state === 'error' && <div className="b-note bad"><p>{errors.tmdb}</p></div>}
        <Row label="TVDB" detail="Optional"
          value={<><State tone="off">Not set</State><button type="button" className="b-btn">Add key</button></>} stack />
      </Group>

      <Collapsible.Root className="b-section">
        <Collapsible.Trigger className="b-disclose"><ChevronRight aria-hidden />Advanced</Collapsible.Trigger>
        <Collapsible.Panel>
          <div className="b-group mt-2">
            <Row label="Indexer proxy" detail="Sends indexer requests through a proxy, for indexers that block your address. Used by Digital Carnage Usenet Indexer Community Edition."
              value={<Switch checked={proxy} onChange={setProxy} label="Indexer proxy" />} top />
            <div className="b-row" style={{ display: 'block' }}>
              <div className="b-field">
                <label htmlFor="b-proxy">Proxy address</label>
                <input id="b-proxy" className="b-input" placeholder="http://proxy:8888" disabled={!proxy} />
              </div>
            </div>
          </div>
        </Collapsible.Panel>
      </Collapsible.Root>

      <Sheet open={adding} onOpenChange={setAdding} title="Add indexer" initialFocus={searchRef} finalFocus={addRef}
        description="Pick yours from the list and only the API key is left to type."
        foot={<SheetClose className="b-btn">Cancel</SheetClose>}>
        <PresetSearch ref={searchRef} onPick={setPicked} picked={picked === 'manual' ? 'manual' : picked?.name} />
        {picked && <IndexerKeyForm key={picked === 'manual' ? 'm' : picked.name} preset={picked} fails={state === 'error'} onDone={() => setAdding(false)} />}
      </Sheet>

      <EditSheet ix={editing} close={() => setEditing(null)} />
    </div>
  );
}

function EditSheet({ ix, close }: { ix: Indexer | null; close: () => void }) {
  const t = useFakeTest();
  useEffect(() => t.reset(), [ix?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ix) return null;
  return (
    <Sheet open={!!ix} onOpenChange={(o) => !o && close()} title={ix.name} description={ix.url}
      foot={<SheetClose className="b-btn">Close</SheetClose>}>
      <div className="b-group">
        <Row label="Health" value={ix.health === 'failing' ? <State tone="bad" wrap>{ix.message}</State> : <State tone="ok">{ix.message}</State>} stack />
      </div>
      <form className="b-group" onSubmit={(e) => { e.preventDefault(); t.run(false); }}>
        <div className="b-row" style={{ display: 'block' }}>
          <div className="b-field">
            <label htmlFor="b-edit-key">API key</label>
            <input id="b-edit-key" className="b-input" autoComplete="off" spellCheck={false} />
          </div>
        </div>
        <div className="b-formfoot">
          <Result phase={t.phase} ok="Test search worked. Saved." bad={errors.indexerTest} />
          <button type="submit" className="b-btn primary" disabled={t.phase === 'testing'}>Save and test search</button>
        </div>
      </form>
      <div>
        <button type="button" className="b-btn" style={{ color: 'var(--b-danger)' }} onClick={close}>Remove indexer</button>
      </div>
    </Sheet>
  );
}
