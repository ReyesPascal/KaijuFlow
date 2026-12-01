// PROTOTYPE, throwaway. Variant K: Status. H's one-line verdict strip, then I's grid: main (connections, recent plays)
// and a rail (today, this install), each rail block level with the main block beside it, rows of one height.
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { CircleCheck, CircleAlert, CircleX, LoaderCircle, RotateCw } from 'lucide-react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Block, Button, StateLine, grid2, rowBase, wrap, type Tone } from './ui';


/** H's one-line verdict strip (E's colours and type), with its one action at the right end. */
function Strip({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const v = verdict(state);
  const [rechecking, setRechecking] = useState(false);
  const tone = v.level === 'ok' ? 'ok' : v.level === 'warn' ? 'warn' : v.level === 'bad' ? 'danger' : 'checking';
  const Icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, checking: LoaderCircle }[tone];
  const box = { ok: 'border-l-[var(--k-ok)] bg-[var(--k-ok-soft)]', warn: 'border-l-[var(--k-warn)] bg-[var(--k-warn-soft)]',
    danger: 'border-l-[var(--k-danger)] bg-[var(--k-danger-soft)]', checking: 'border-l-[var(--k-border-strong)] bg-[var(--k-raised)]' }[tone];
  const fg = { ok: 'text-[var(--k-ok)]', warn: 'text-[var(--k-warn)]', danger: 'text-[var(--k-danger)]', checking: 'text-[var(--k-text-muted)]' }[tone];
  const failing = indexers.find((i) => i.health === 'failing')!;
  const sub =
    state === 'normal' ? `${failing.name}: ${failing.message}.`
    : state === 'error' ? 'It restarts by itself. If this stays, restart KaijuFlow.'
    : state === 'empty' ? 'Three short steps: create a login, connect, then install.'
    : 'Asking AltMount, your Usenet provider and each indexer.';
  return (
    <div className={clsx('flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--k-radius)] border border-l-4 border-[var(--k-border)] py-2.5 pl-4 pr-3', box)}>
      <Icon aria-hidden size={20} strokeWidth={2.5} className={clsx('shrink-0', fg, tone === 'checking' && 'animate-spin')} />
      <div className="flex min-w-0 flex-[1_1_320px] flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h1 tabIndex={-1} className="k-display text-[17px] font-bold leading-6 outline-none">
          <span className="sr-only">{tone === 'ok' ? 'All good' : tone === 'warn' ? 'Needs a look' : tone === 'danger' ? 'Not working' : 'Checking'}: </span>{v.text}
        </h1>
        <span className="min-w-0 text-[13px] text-[var(--k-text-muted)]">{sub}</span>
      </div>
      <div className="ml-auto flex gap-2">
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

type Area = { name: string; tone: Tone; state: string; detail?: string; action?: { label: string; on: () => void } };

function areas(state: ViewState, go: (s: Screen) => void): Area[] {
  const failing = indexers.find((i) => i.health === 'failing')!;
  const on = indexers.filter((i) => i.enabled);
  const ok = on.filter((i) => i.health === 'ok').length;
  if (state === 'empty') return [
    { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}` },
    { name: 'Usenet provider', tone: 'off', state: 'Not set up', detail: 'KaijuFlow needs your provider to read releases.', action: { label: 'Add provider', on: () => go('connect') } },
    { name: 'Indexers', tone: 'off', state: 'None yet', detail: 'An indexer is where KaijuFlow finds releases.', action: { label: 'Add an indexer', on: () => go('connect') } },
    { name: 'Title lookups', tone: 'off', state: 'TMDB key needed', detail: 'Turns a title into the IDs indexers search by.', action: { label: 'Add TMDB key', on: () => go('connect') } },
  ];
  return [
    state === 'error'
      ? { name: 'AltMount', tone: 'danger', state: 'Not answering', detail: 'Connection refused at http://altmount:8080' }
      : { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}` },
    state === 'error'
      ? { name: 'Usenet provider', tone: 'danger', state: 'Login failed', detail: 'The server rejected the password', action: { label: 'Update password', on: () => go('connect') } }
      : { name: 'Usenet provider', tone: 'ok', state: provider.message, detail: `${provider.host}, KaijuFlow uses ${provider.kfConnections}` },
    { name: 'Indexers', tone: 'warn', state: `${ok} answering, 1 failing, ${indexers.length - on.length} off`,
      detail: `${failing.name}: login failed`, action: { label: 'Open indexers', on: () => go('indexers') } },
    state === 'error'
      ? { name: 'Title lookups', tone: 'danger', state: 'TMDB key not valid', detail: 'Copy the long API Read Access Token again', action: { label: 'Update TMDB key', on: () => go('indexers') } }
      : { name: 'Title lookups', tone: 'ok', state: `TMDB ${titleLookups.tmdb.message.toLowerCase()}`, detail: 'TVDB not set (optional)',
          action: { label: 'Set up TVDB', on: () => go('indexers') } },
  ];
}

const rows = 'divide-y divide-[var(--k-border)]';
/** Main tables: a 140px label column, then the state, then the action at the right end. */
const mainRow = clsx(rowBase, 'grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[128px_minmax(0,1fr)_auto] sm:items-start');
/** Rail rows: words on the left, the value or action at the right end. */
const railRow = clsx(rowBase, 'flex items-start justify-between gap-4');

function Two({ top, sub, tone }: { top: React.ReactNode; sub?: React.ReactNode; tone?: Tone }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {tone ? <StateLine tone={tone}>{top}</StateLine> : <span className="font-semibold">{top}</span>}
      {sub && <span className="text-[13px] text-[var(--k-text-muted)] [overflow-wrap:anywhere]">{sub}</span>}
    </span>
  );
}

export function StatusPage({ state, go, intent, done }: { state: ViewState; go: (s: Screen) => void; intent: string | null; done: () => void }) {
  const loading = state === 'loading';
  const empty = state === 'empty';
  const [cleared, setCleared] = useState<'idle' | 'busy' | 'done'>('idle');
  const clear = () => { if (cleared === 'busy') return; setCleared('busy'); setTimeout(() => setCleared('done'), 600); };
  useEffect(() => {
    if (intent !== 'clear-cache') return;
    done();
    document.getElementById('k-cache-btn')?.focus();
    clear();
  }, [intent, done]);

  return (
    <main className={clsx(wrap, 'flex flex-col gap-6')}>
      <Strip state={state} go={go} />
      <div className={clsx(grid2, 'xl:grid-rows-[auto_auto] xl:gap-y-8')}>
        <Block title="Connections" note={!loading && 'Checked 2 min ago'} className="xl:col-start-1 xl:row-start-1">
          <ul className={rows} aria-busy={loading}>
            {loading
              ? ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((n) => (
                  <li key={n} className={mainRow}>
                    <span className="font-semibold">{n}</span>
                    <StateLine tone="checking">Checking…</StateLine>
                  </li>
                ))
              : areas(state, go).map((a) => (
                  <li key={a.name} className={mainRow}>
                    <span className="font-semibold">{a.name}</span>
                    <Two tone={a.tone} top={a.state} sub={a.detail} />
                    <span className="sm:justify-self-end">
                      {a.action && (
                        <Button kind="quiet" onClick={a.action.on}>{a.action.label}</Button>
                      )}
                    </span>
                  </li>
                ))}
          </ul>
        </Block>

        <Block title="Recent plays" note={!loading && !empty && `Last 24 hours, ${plays.filter((p) => p.result === 'failed').length} did not play`} className="xl:col-start-1 xl:row-start-2">
          {loading ? (
            <ul className={rows} aria-busy>{[0, 1, 2].map((i) => <li key={i} className={mainRow}><span className="text-[13px] text-[var(--k-text-muted)]">…</span><StateLine tone="checking">Loading plays…</StateLine></li>)}</ul>
          ) : empty ? (
            <p className={clsx(rowBase, 'text-[var(--k-text-muted)]')}>Nothing played yet. After setup, choose KaijuFlow ▶ Play in your player.</p>
          ) : (
            <ol className={rows}>
              {plays.map((p) => (
                <li key={p.title + p.when} className={clsx(mainRow, p.result === 'failed' && 'bg-[var(--k-danger-soft)]')}>
                  <span className="text-[13px] tabular-nums leading-5 text-[var(--k-text-muted)]">{p.when}</span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{p.title}</span>
                    <span className={clsx('text-[13px]', p.result === 'failed' ? 'text-[var(--k-danger)]' : 'text-[var(--k-text-muted)]')}>{p.detail}</span>
                  </span>
                  <span className="sm:justify-self-end">
                    {p.result === 'played'
                      ? <StateLine tone="ok">Played in {p.seconds?.toFixed(1)} s</StateLine>
                      : <StateLine tone="danger">Did not play</StateLine>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Block>

        <Block title="Today" note={!loading && !empty && 'Since midnight'} className="xl:col-start-2 xl:row-start-1">
          {loading ? (
            <ul className={rows} aria-busy>{['Plays', 'Did not play', 'Title to video'].map((k) => <li key={k} className={railRow}><span className="font-semibold">{k}</span><StateLine tone="checking">…</StateLine></li>)}</ul>
          ) : empty ? (
            <p className={clsx(rowBase, 'text-[var(--k-text-muted)]')}>No plays yet today.</p>
          ) : (
            <dl className={rows}>
              {[
                { k: 'Plays', note: 'Started from a player', v: String(today.plays) },
                { k: 'Did not play', note: plays.find((p) => p.result === 'failed')?.title, v: String(today.failed) },
                { k: 'Title to video', note: 'Median', v: `${today.medianSeconds} s` },
              ].map((x) => (
                <div key={x.k} className={railRow}>
                  <dt className="flex min-w-0 flex-col gap-0.5"><span className="font-semibold">{x.k}</span><span className="text-[13px] text-[var(--k-text-muted)]">{x.note}</span></dt>
                  <dd className="k-display text-[20px] font-bold leading-6 tabular-nums">{x.v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Block>

        <Block title="This KaijuFlow" className="xl:col-start-2 xl:row-start-2">
          <ul className={rows}>
            <li className={railRow}>
              <Two top={<>Version <span className="tabular-nums">{version.current}</span></>} sub={<span className="font-medium text-[var(--k-warn)]">{version.available} is available</span>} />
              <Button kind="quiet">How to update</Button>
            </li>
            <li className={railRow}>
              <Two top={`In ${version.available}`} sub={version.notes} />
            </li>
            <li className={railRow}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">Cache</span>
                <span role="status" aria-live="polite" className="text-[13px] text-[var(--k-text-muted)]">
                  {cleared === 'busy' ? <StateLine tone="checking" className="text-[13px]">Clearing…</StateLine>
                    : cleared === 'done' ? <StateLine tone="ok" className="text-[13px]">Cache cleared</StateLine>
                    : 'Saved searches and Source checks. Settings stay.'}
                </span>
              </span>
              <Button id="k-cache-btn" kind="quiet" onClick={clear} disabled={loading} aria-busy={cleared === 'busy'}>Clear cache</Button>
            </li>
          </ul>
        </Block>
      </div>
    </main>
  );
}
