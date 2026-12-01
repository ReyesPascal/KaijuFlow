// PROTOTYPE, throwaway. Variant I: Status. E's verdict band, then main (connections, recent plays) and a rail (today, this install)
// in one two-row grid: each rail block starts level with the main block beside it, and rows share one height.
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { CircleCheck, CircleAlert, CircleX, LoaderCircle, RotateCw } from 'lucide-react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Block, Button, StateLine, grid2, rowBase, wrap, type Tone } from './ui';


function Band({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const v = verdict(state);
  const [rechecking, setRechecking] = useState(false);
  const tone = v.level === 'ok' ? 'ok' : v.level === 'warn' ? 'warn' : v.level === 'bad' ? 'danger' : 'checking';
  const Icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, checking: LoaderCircle }[tone];
  const bg = { ok: 'bg-[var(--i-ok-soft)]', warn: 'bg-[var(--i-warn-soft)]', danger: 'bg-[var(--i-danger-soft)]', checking: 'bg-[var(--i-raised)]' }[tone];
  const fg = { ok: 'text-[var(--i-ok)]', warn: 'text-[var(--i-warn)]', danger: 'text-[var(--i-danger)]', checking: 'text-[var(--i-text-muted)]' }[tone];
  const failing = indexers.find((i) => i.health === 'failing')!;
  const sub =
    state === 'normal' ? `${failing.name}: ${failing.message}.`
    : state === 'error' ? errors.altmount
    : state === 'empty' ? 'Three short steps: create a login, connect your Usenet provider and an indexer, then install.'
    : 'Asking AltMount, your Usenet provider and each indexer.';

  return (
    <div className={clsx('border-b border-[var(--i-border)]', bg)}>
      <div className={clsx(wrap, 'flex flex-col gap-6 py-9 md:py-12')}>
        <div className="flex max-w-[760px] flex-col gap-3">
          <p className={clsx('flex items-center gap-2 text-[15px] font-semibold', fg)}>
            <Icon aria-hidden size={18} strokeWidth={2.5} className={tone === 'checking' ? 'animate-spin' : ''} />
            {tone === 'ok' ? 'All good' : tone === 'warn' ? (state === 'empty' ? 'Not set up' : 'Needs a look') : tone === 'danger' ? 'Not working' : 'Checking'}
          </p>
          <h1 className="i-display text-[34px] font-bold leading-[1.1] tracking-[-0.01em] md:text-[44px] [text-wrap:balance]">{v.text}</h1>
          <p className="max-w-[64ch] text-[15px] text-[var(--i-text-muted)]">{sub}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {state === 'normal' && <Button kind="primary" onClick={() => go('indexers')}>Fix {failing.name}</Button>}
          {state === 'empty' && <Button kind="primary" onClick={() => go('connect')}>Finish setup</Button>}
          {state === 'error' && (
            <Button onClick={() => { setRechecking(true); setTimeout(() => setRechecking(false), 900); }} disabled={rechecking}>
              <RotateCw aria-hidden size={16} className={rechecking ? 'animate-spin' : ''} />
              {rechecking ? 'Checking…' : 'Check again'}
            </Button>
          )}
        </div>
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
      ? { name: 'AltMount', tone: 'danger', state: 'Not answering', detail: 'Connection refused at http://altmount:8080. It restarts by itself.' }
      : { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}` },
    state === 'error'
      ? { name: 'Usenet provider', tone: 'danger', state: errors.provider, detail: provider.host, action: { label: 'Update password', on: () => go('connect') } }
      : { name: 'Usenet provider', tone: 'ok', state: provider.message, detail: `${provider.host}. KaijuFlow uses ${provider.kfConnections} of them.` },
    { name: 'Indexers', tone: 'warn', state: `${ok} answering, 1 failing, ${indexers.length - on.length} off`,
      detail: `${failing.name}: ${failing.message}.`, action: { label: `Fix ${failing.name}`, on: () => go('indexers') } },
    state === 'error'
      ? { name: 'Title lookups', tone: 'danger', state: 'TMDB key not valid', detail: errors.tmdb, action: { label: 'Update TMDB key', on: () => go('indexers') } }
      : { name: 'Title lookups', tone: 'ok', state: `TMDB ${titleLookups.tmdb.message.toLowerCase()}`, detail: `TVDB ${titleLookups.tvdb.message.charAt(0).toLowerCase()}${titleLookups.tvdb.message.slice(1)}.`,
          action: { label: 'Set up TVDB', on: () => go('indexers') } },
  ];
}

const rows = 'divide-y divide-[var(--i-border)]';
/** Main tables: a 140px label column, then the state, then the action at the right end. */
const mainRow = clsx(rowBase, 'grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[140px_minmax(0,1fr)_auto] sm:items-start');
/** Rail rows: words on the left, the value or action at the right end. */
const railRow = clsx(rowBase, 'flex items-start justify-between gap-4');

function Two({ top, sub, tone }: { top: React.ReactNode; sub?: React.ReactNode; tone?: Tone }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {tone ? <StateLine tone={tone}>{top}</StateLine> : <span className="font-semibold">{top}</span>}
      {sub && <span className="text-[13px] text-[var(--i-text-muted)] [overflow-wrap:anywhere]">{sub}</span>}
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
    document.getElementById('i-cache-btn')?.focus();
    clear();
  }, [intent, done]);

  return (
    <main>
      <Band state={state} go={go} />
      <div className={clsx(wrap, grid2, 'py-10 lg:grid-rows-[auto_auto] lg:gap-y-12')}>
        <Block title="Connections" aside={!loading && 'Checked 2 min ago'} className="lg:col-start-1 lg:row-start-1">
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
                        <Button kind={a.tone === 'ok' ? 'quiet' : 'secondary'} onClick={a.action.on} className="mt-2 sm:mt-0">{a.action.label}</Button>
                      )}
                    </span>
                  </li>
                ))}
          </ul>
        </Block>

        <Block title="Recent plays" aside={!loading && !empty && 'Last 24 hours'} className="lg:col-start-1 lg:row-start-2">
          {loading ? (
            <ul className={rows} aria-busy>{[0, 1, 2].map((i) => <li key={i} className={mainRow}><span className="text-[13px] text-[var(--i-text-muted)]">…</span><StateLine tone="checking">Loading plays…</StateLine></li>)}</ul>
          ) : empty ? (
            <p className={clsx(rowBase, 'text-[var(--i-text-muted)]')}>Nothing played yet. After setup, open a title in your player and choose KaijuFlow ▶ Play; it shows here.</p>
          ) : (
            <ol className={rows}>
              {plays.map((p) => (
                <li key={p.title + p.when} className={clsx(mainRow, p.result === 'failed' && 'bg-[var(--i-danger-soft)]')}>
                  <span className="text-[13px] tabular-nums leading-[22px] text-[var(--i-text-muted)]">{p.when}</span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-semibold">{p.title}</span>
                    <span className={clsx('text-[13px]', p.result === 'failed' ? 'text-[var(--i-danger)]' : 'text-[var(--i-text-muted)]')}>{p.detail}</span>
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

        <Block title="Today" className="lg:col-start-2 lg:row-start-1">
          {loading ? (
            <ul className={rows} aria-busy>{['Plays', 'Did not play', 'Title to video'].map((k) => <li key={k} className={railRow}><span className="font-semibold">{k}</span><StateLine tone="checking">…</StateLine></li>)}</ul>
          ) : empty ? (
            <p className={clsx(rowBase, 'text-[var(--i-text-muted)]')}>No plays yet today.</p>
          ) : (
            <dl className={rows}>
              {[
                { k: 'Plays', note: 'Since midnight', v: String(today.plays) },
                { k: 'Did not play', note: plays.find((p) => p.result === 'failed')?.title, v: String(today.failed) },
                { k: 'Title to video', note: 'Median, press to picture', v: `${today.medianSeconds} s` },
              ].map((x) => (
                <div key={x.k} className={railRow}>
                  <dt className="flex min-w-0 flex-col gap-0.5"><span className="font-semibold">{x.k}</span><span className="text-[13px] text-[var(--i-text-muted)]">{x.note}</span></dt>
                  <dd className="i-display text-[28px] font-bold leading-none tabular-nums">{x.v}</dd>
                </div>
              ))}
            </dl>
          )}
        </Block>

        <Block title="This KaijuFlow" className="lg:col-start-2 lg:row-start-2">
          <ul className={rows}>
            <li className={railRow}>
              <Two top={<>Version <span className="tabular-nums">{version.current}</span></>} sub={<span className="font-medium text-[var(--i-warn)]">{version.available} is available</span>} />
              <Button kind="quiet">How to update</Button>
            </li>
            <li className={railRow}>
              <Two top={`What ${version.available} changes`} sub={version.notes} />
            </li>
            <li className={railRow}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-semibold">Cache</span>
                <span role="status" aria-live="polite" className="text-[13px] text-[var(--i-text-muted)]">
                  {cleared === 'busy' ? <StateLine tone="checking" className="text-[13px]">Clearing…</StateLine>
                    : cleared === 'done' ? <StateLine tone="ok" className="text-[13px]">Cache cleared</StateLine>
                    : 'Forgets saved searches and Source checks. Settings stay.'}
                </span>
              </span>
              <Button id="i-cache-btn" onClick={clear} disabled={loading} aria-busy={cleared === 'busy'}>Clear cache</Button>
            </li>
          </ul>
        </Block>
      </div>
    </main>
  );
}
