// PROTOTYPE, throwaway. Variant H: Status. A one-line verdict strip, then A-style tables:
// Connections (area / state / last check / action), Recent plays with today's numbers, This install.
import { useEffect, useRef, useState } from 'react';
import { CircleCheck, CircleAlert, CircleX, LoaderCircle, RotateCw } from 'lucide-react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Button, Section, StateLine, type Tone } from './ui';
import type { Intent } from './index';

function Strip({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const v = verdict(state);
  const [rechecking, setRechecking] = useState(false);
  const tone = v.level === 'ok' ? 'ok' : v.level === 'warn' ? 'warn' : v.level === 'bad' ? 'danger' : 'checking';
  const Icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, checking: LoaderCircle }[tone];
  const failing = indexers.find((i) => i.health === 'failing')!;
  const sub =
    state === 'normal' ? `${failing.name}: ${failing.message}.`
    : state === 'error' ? 'AltMount restarts by itself. If this stays, restart KaijuFlow.'
    : state === 'empty' ? 'Three short steps: create a login, connect, then install.'
    : 'Asking AltMount, your Usenet provider and each indexer.';
  return (
    <div className={`h-strip ${tone}`} role="status">
      <Icon aria-hidden size={20} strokeWidth={2.5} className={`icon ${tone === 'checking' ? 'animate-spin' : ''}`} />
      <div className="text">
        <h1>{v.text}</h1>
        <span className="sub">{sub}</span>
      </div>
      <div className="acts">
        {state === 'normal' && <Button kind="primary" onClick={() => go('indexers')}>Fix {failing.name}</Button>}
        {state === 'empty' && <Button kind="primary" onClick={() => go('connect')}>Finish setup</Button>}
        {state === 'error' && (
          <Button onClick={() => { setRechecking(true); setTimeout(() => setRechecking(false), 900); }} disabled={rechecking}>
            <RotateCw aria-hidden size={15} className={rechecking ? 'animate-spin' : ''} />
            {rechecking ? 'Checking…' : 'Check again'}
          </Button>
        )}
      </div>
    </div>
  );
}

type Area = { name: string; tone: Tone; state: string; detail?: string; when?: string; action?: { label: string; on: () => void; primary?: boolean } };

function areas(state: ViewState, go: (s: Screen) => void): Area[] {
  const failing = indexers.find((i) => i.health === 'failing')!;
  const on = indexers.filter((i) => i.enabled);
  const ok = on.filter((i) => i.health === 'ok').length;
  if (state === 'empty') return [
    { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}`, when: 'just now' },
    { name: 'Usenet provider', tone: 'off', state: 'Not set up', detail: 'KaijuFlow needs your provider to read releases.', action: { label: 'Add provider', on: () => go('connect') } },
    { name: 'Indexers', tone: 'off', state: 'None yet', detail: 'Where KaijuFlow finds releases.', action: { label: 'Add an indexer', on: () => go('connect') } },
    { name: 'Title lookups', tone: 'off', state: 'TMDB key needed', detail: 'Turns a title into the IDs indexers search by.', action: { label: 'Add TMDB key', on: () => go('connect') } },
  ];
  return [
    state === 'error'
      ? { name: 'AltMount', tone: 'danger', state: 'Not answering', detail: errors.altmount, when: 'just now' }
      : { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}`, when: '2 min ago' },
    state === 'error'
      ? { name: 'Usenet provider', tone: 'danger', state: errors.provider, detail: provider.host, when: 'just now', action: { label: 'Update password', on: () => go('connect') } }
      : { name: 'Usenet provider', tone: 'ok', state: provider.message, detail: `${provider.host}. KaijuFlow uses ${provider.kfConnections} of them.`, when: '2 min ago', action: { label: 'Open', on: () => go('connect') } },
    { name: 'Indexers', tone: 'warn', state: `${ok} answering, 1 failing, ${indexers.length - on.length} off`,
      detail: `${failing.name}: ${failing.message}.`, when: '5 min ago', action: { label: 'Open indexers', on: () => go('indexers') } },
    state === 'error'
      ? { name: 'Title lookups', tone: 'danger', state: 'TMDB key not valid', detail: errors.tmdb, when: 'just now', action: { label: 'Update TMDB key', on: () => go('indexers') } }
      : { name: 'Title lookups', tone: 'ok', state: `TMDB ${titleLookups.tmdb.message.toLowerCase()}`, detail: `TVDB ${titleLookups.tvdb.message.charAt(0).toLowerCase()}${titleLookups.tvdb.message.slice(1)}.`,
          when: '2 min ago', action: { label: 'Set up TVDB', on: () => go('indexers') } },
  ];
}

function Skel({ w }: { w: string }) { return <span aria-hidden className="h-skel block" style={{ width: w, height: 12 }} />; }

/** Column widths shared by every Status table, so their columns line up down the page. */
function Cols() {
  return (
    <colgroup>
      <col style={{ width: 180 }} />
      <col />
      <col style={{ width: 140 }} />
      <col style={{ width: 170 }} />
    </colgroup>
  );
}

export function StatusPage({ state, go, intent, take }: { state: ViewState; go: (s: Screen) => void; intent: Intent | null; take: () => Intent | null }) {
  const loading = state === 'loading';
  const empty = state === 'empty';
  const [cleared, setCleared] = useState<'idle' | 'busy' | 'done'>('idle');
  const clearBtn = useRef<HTMLButtonElement>(null);
  const clear = () => { setCleared('busy'); setTimeout(() => setCleared('done'), 600); };

  useEffect(() => {
    if (intent?.kind === 'clear-cache') { take(); clearBtn.current?.focus(); clearBtn.current?.scrollIntoView({ block: 'center' }); }
  }, [intent, take]);

  return (
    <main className="h-wrap flex flex-col gap-6 py-6">
      <Strip state={state} go={go} />

      <Section title="Connections" note={!loading && 'Checked every 5 minutes'}>
        <table className="h-table" aria-busy={loading}>
          <Cols />
          <thead><tr><th scope="col">Area</th><th scope="col">State</th><th scope="col">Last check</th><th scope="col" className="end"><span className="sr-only">Action</span></th></tr></thead>
          <tbody>
            {loading
              ? ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((n) => (
                  <tr key={n}><td className="lbl">{n}</td><td data-label="State"><StateLine tone="checking">Checking…</StateLine></td><td className="quiet hide-sm" data-label="Last check">…</td><td className="hide-sm" /></tr>
                ))
              : areas(state, go).map((a) => (
                  <tr key={a.name}>
                    <td className="lbl">{a.name}</td>
                    <td data-label="State">
                      <StateLine tone={a.tone}>{a.state}</StateLine>
                      {a.detail && <span className="sub">{a.detail}</span>}
                    </td>
                    <td className="quiet num" data-label="Last check">{a.when ?? 'Not checked'}</td>
                    <td className="end">
                      {a.action && <Button kind={a.tone === 'danger' || (empty && a.tone === 'off') ? 'secondary' : 'quiet'} onClick={a.action.on}>{a.action.label}</Button>}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </Section>

      <Section title="Recent plays"
        note={loading ? undefined : empty ? 'Nothing played yet' : (
          <>Today <strong className="num font-semibold text-[var(--h-text)]">{today.plays}</strong> plays, <strong className="num font-semibold text-[var(--h-text)]">{today.failed}</strong> did not play, median title to video <strong className="num font-semibold text-[var(--h-text)]">{today.medianSeconds} s</strong></>
        )}>
        {empty ? (
          <p className="rounded-[var(--h-radius)] border border-[var(--h-border)] bg-[var(--h-surface)] px-3 py-3 text-[var(--h-text-muted)]">After setup, open a title in your player and choose KaijuFlow ▶ Play; it shows here.</p>
        ) : (
          <table className="h-table">
            <Cols />
            <thead><tr><th scope="col">Title</th><th scope="col">What happened</th><th scope="col">When</th><th scope="col"><span className="sr-only">Nothing</span></th></tr></thead>
            <tbody>
              {loading
                ? [0, 1, 2].map((i) => <tr key={i}><td><Skel w="70%" /></td><td><Skel w="50%" /></td><td className="hide-sm"><Skel w="40%" /></td><td className="hide-sm" /></tr>)
                : plays.map((p) => (
                    <tr key={p.title + p.when} className={p.result === 'failed' ? 'bad' : undefined}>
                      <td className="lbl">{p.title}</td>
                      <td data-label="What happened">
                        {p.result === 'played'
                          ? <StateLine tone="ok">Played in <span className="num">{p.seconds?.toFixed(1)}</span> s</StateLine>
                          : <StateLine tone="danger">Did not play</StateLine>}
                        <span className={`sub${p.result === 'failed' ? ' bad' : ''}`}>{p.detail}</span>
                      </td>
                      <td className="quiet num" data-label="When">{p.when}</td>
                      <td className="hide-sm" />
                    </tr>
                  ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="This install">
        <table className="h-table">
          <Cols />
          <thead><tr><th scope="col">Item</th><th scope="col">State</th><th scope="col"><span className="sr-only">When</span></th><th scope="col" className="end"><span className="sr-only">Action</span></th></tr></thead>
          <tbody>
            <tr>
              <td className="lbl">Version</td>
              <td data-label="State">
                <span className="font-medium">You run <span className="num">{version.current}</span>. <span className="text-[var(--h-accent-text)]"><span className="num">{version.available}</span> is available.</span></span>
                <span className="sub">{version.notes}</span>
              </td>
              <td className="quiet hide-sm" />
              <td className="end"><Button kind="quiet">How to update</Button></td>
            </tr>
            <tr>
              <td className="lbl">Cache</td>
              <td data-label="State">
                <span role="status" aria-live="polite">
                  {cleared === 'busy' ? <StateLine tone="checking">Clearing…</StateLine>
                    : cleared === 'done' ? <StateLine tone="ok">Cache cleared</StateLine>
                    : <span className="font-medium">Saved searches and Source checks</span>}
                </span>
                <span className="sub">Settings stay. The next play of each title is a little slower.</span>
              </td>
              <td className="quiet hide-sm">{cleared === 'done' ? 'just now' : ''}</td>
              <td className="end"><Button ref={clearBtn} onClick={clear} disabled={cleared === 'busy' || loading}>Clear cache</Button></td>
            </tr>
          </tbody>
        </table>
      </Section>
    </main>
  );
}
