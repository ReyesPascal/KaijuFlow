// PROTOTYPE, throwaway. Direction M/F: Status. E's verdict band, then one column of aligned tables
// (label column 200px, state in words, a right-aligned action column), as in A.
import { useRef, useState } from 'react';
import clsx from 'clsx';
import { CircleCheck, CircleAlert, CircleX, LoaderCircle, RotateCw } from 'lucide-react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Actions, Button, Row, Sec, StateLine, Table, focusId, useIntent, wrap, type Tone } from './ui';
import type { Intent } from './index';

function Band({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const v = verdict(state);
  const [rechecking, setRechecking] = useState(false);
  const tone = v.level === 'ok' ? 'ok' : v.level === 'warn' ? 'warn' : v.level === 'bad' ? 'danger' : 'checking';
  const Icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, checking: LoaderCircle }[tone];
  const bg = { ok: 'bg-[var(--m-ok-soft)]', warn: 'bg-[var(--m-warn-soft)]', danger: 'bg-[var(--m-danger-soft)]', checking: 'bg-[var(--m-raised)]' }[tone];
  const fg = { ok: 'text-[var(--m-ok)]', warn: 'text-[var(--m-warn)]', danger: 'text-[var(--m-danger)]', checking: 'text-[var(--m-text-muted)]' }[tone];
  const failing = indexers.find((i) => i.health === 'failing')!;
  const sub =
    state === 'normal' ? `${failing.name}: ${failing.message}.`
    : state === 'error' ? errors.altmount
    : state === 'empty' ? 'Three short steps: create a login, connect your Usenet provider and an indexer, then install.'
    : 'Asking AltMount, your Usenet provider and each indexer.';

  return (
    <div className={clsx('border-b border-[var(--m-border)]', bg)}>
      <div className={clsx(wrap, 'flex flex-col gap-6 py-9 md:py-12')}>
        <div className="flex max-w-[760px] flex-col gap-3">
          <p className={clsx('flex items-center gap-2 font-semibold', fg)}>
            <Icon aria-hidden size={18} strokeWidth={2.5} className={tone === 'checking' ? 'animate-spin' : ''} />
            {tone === 'ok' ? 'All good' : tone === 'warn' ? (state === 'empty' ? 'Not set up' : 'Needs a look') : tone === 'danger' ? 'Not working' : 'Checking'}
          </p>
          <h1 className="m-display text-[34px] font-bold leading-[1.1] tracking-[-0.01em] [text-wrap:balance] md:text-[44px]">{v.text}</h1>
          <p className="max-w-[64ch] text-[var(--m-text-muted)]">{sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {state === 'normal' && <Button kind="primary" onClick={() => go('indexers')}>Fix {failing.name}</Button>}
          {state === 'empty' && <Button kind="primary" onClick={() => go('connect')}>Finish setup</Button>}
          {state === 'error' && (
            <Button kind="primary" onClick={() => { setRechecking(true); setTimeout(() => setRechecking(false), 900); }} disabled={rechecking}>
              <RotateCw aria-hidden size={16} className={rechecking ? 'animate-spin' : ''} />
              {rechecking ? 'Checking…' : 'Check again'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

type Area = { name: string; tone: Tone; state: string; detail?: string; checked?: string; action?: { label: string; on: () => void } };

function areas(state: ViewState, go: (s: Screen) => void): Area[] {
  const failing = indexers.find((i) => i.health === 'failing')!;
  const on = indexers.filter((i) => i.enabled);
  const ok = on.filter((i) => i.health === 'ok').length;
  if (state === 'empty') return [
    { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.detail} ${altmount.version}.`, checked: '2 min ago' },
    { name: 'Usenet provider', tone: 'off', state: 'Not set up', detail: 'KaijuFlow needs your provider to read releases.', action: { label: 'Add provider', on: () => go('connect') } },
    { name: 'Indexers', tone: 'off', state: 'None yet', detail: 'An indexer is where KaijuFlow finds releases.', action: { label: 'Add an indexer', on: () => go('connect') } },
    { name: 'Title lookups', tone: 'off', state: 'TMDB key needed', detail: 'Turns a title into the IDs indexers search by.', action: { label: 'Add TMDB key', on: () => go('connect') } },
  ];
  return [
    state === 'error'
      ? { name: 'AltMount', tone: 'danger', state: 'Not answering', detail: 'Connection refused at http://altmount:8080. It restarts by itself.', checked: 'just now' }
      : { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.detail} ${altmount.version}.`, checked: '2 min ago' },
    state === 'error'
      ? { name: 'Usenet provider', tone: 'danger', state: errors.provider, detail: provider.host, checked: 'just now', action: { label: 'Update password', on: () => go('connect') } }
      : { name: 'Usenet provider', tone: 'ok', state: provider.message, detail: `${provider.host}. KaijuFlow uses ${provider.kfConnections} of them.`, checked: '2 min ago' },
    { name: 'Indexers', tone: 'warn', state: `${ok} answering, 1 failing, ${indexers.length - on.length} off`,
      detail: `${failing.name}: ${failing.message}.`, checked: failing.lastCheck, action: { label: `Fix ${failing.name}`, on: () => go('indexers') } },
    state === 'error'
      ? { name: 'Title lookups', tone: 'danger', state: 'TMDB key not valid', detail: errors.tmdb, checked: 'just now', action: { label: 'Update TMDB key', on: () => go('indexers') } }
      : { name: 'Title lookups', tone: 'ok', state: `TMDB ${titleLookups.tmdb.message.toLowerCase()}`, detail: `TVDB ${titleLookups.tvdb.message.charAt(0).toLowerCase()}${titleLookups.tvdb.message.slice(1)}.`,
          checked: '2 min ago', action: { label: 'Set up TVDB', on: () => go('indexers') } },
  ];
}

const muted = 'text-[13px] text-[var(--m-text-muted)]';

export function StatusPage({ state, go, intent }: { state: ViewState; go: (s: Screen) => void; intent: Intent | null }) {
  const loading = state === 'loading';
  const empty = state === 'empty';
  const [cleared, setCleared] = useState<'idle' | 'busy' | 'done'>('idle');
  const clearBtn = useRef<HTMLButtonElement>(null);
  const clear = () => { setCleared('busy'); setTimeout(() => setCleared('done'), 600); };

  useIntent(intent, (t) => {
    if (t === 'clear-cache') { focusId('m-install'); clearBtn.current?.focus(); if (!loading) clear(); }
    else focusId(`m-${t}`);
  });

  return (
    <main>
      <Band state={state} go={go} />
      <div className={clsx(wrap, 'flex flex-col gap-10 py-10')}>
        <Sec title="Connections" note={loading ? undefined : 'Checked every 2 minutes'}>
          <Table label="Connections" busy={loading} cols="200px minmax(0,1fr) 110px 200px" head={['Area', 'State', 'Last check', '']}>
            {loading
              ? ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((n) => (
                  <Row key={n}><span className="font-semibold">{n}</span><StateLine tone="checking">Checking…</StateLine><span /><span /></Row>
                ))
              : areas(state, go).map((a) => (
                  <Row key={a.name}>
                    <span className="font-semibold">{a.name}</span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <StateLine tone={a.tone}>{a.state}</StateLine>
                      {a.detail && <span className={clsx(muted, '[overflow-wrap:anywhere]')}>{a.detail}</span>}
                    </span>
                    <span className={clsx(muted, 'md:pt-0.5')}>{a.checked && <><span className="md:sr-only">Checked </span>{a.checked}</>}</span>
                    <Actions>{a.action && <Button onClick={a.action.on}>{a.action.label}</Button>}</Actions>
                  </Row>
                ))}
          </Table>
        </Sec>

        <Sec title="Recent plays" note={empty || loading ? undefined : 'Last 24 hours'} id="m-plays">
          {loading ? (
            <Table label="Recent plays" busy cols="200px minmax(0,1fr)">
              <Row><span className="font-semibold">Today</span><StateLine tone="checking">Loading…</StateLine></Row>
            </Table>
          ) : empty ? (
            <Table label="Recent plays" cols="200px minmax(0,1fr)">
              <Row><span className="font-semibold">Nothing yet</span><span className="text-[var(--m-text-muted)]">After setup, open a title in your player and choose KaijuFlow ▶ Play; it shows here.</span></Row>
            </Table>
          ) : (
            <>
              <Table label="Today" cols="200px repeat(3, minmax(0,1fr))">
                <Row>
                  <span className="font-semibold md:pt-1">Today</span>
                  {[
                    { v: String(today.plays), k: 'plays' },
                    { v: String(today.failed), k: 'did not play' },
                    { v: `${today.medianSeconds} s`, k: 'from title to video (median)' },
                  ].map((x) => (
                    <span key={x.k} className="flex items-baseline gap-2">
                      <span className="m-display text-[20px] font-bold tabular-nums">{x.v}</span>
                      <span className={muted}>{x.k}</span>
                    </span>
                  ))}
                </Row>
              </Table>
              <Table label="Recent plays" cols="200px 100px 150px minmax(0,1fr)" head={['Title', 'When', 'Result', 'What happened']}>
                {plays.map((p) => (
                  <Row key={p.title + p.when} tone={p.result === 'failed' ? 'danger' : undefined}>
                    <span className="font-semibold">{p.title}</span>
                    <span className={clsx('tabular-nums', 'text-[var(--m-text-muted)]')}>{p.when}</span>
                    {p.result === 'played'
                      ? <StateLine tone="ok">Played in {p.seconds?.toFixed(1)} s</StateLine>
                      : <StateLine tone="danger">Did not play</StateLine>}
                    <span className={p.result === 'failed' ? 'text-[var(--m-danger)]' : 'text-[var(--m-text-muted)]'}>{p.detail}</span>
                  </Row>
                ))}
              </Table>
            </>
          )}
        </Sec>

        <Sec title="This install" id="m-install">
          <Table label="This install" cols="200px minmax(0,1fr) 200px">
            <Row>
              <span className="font-semibold">Version</span>
              <span className="flex flex-col gap-0.5">
                <span>You run <strong className="font-semibold tabular-nums">{version.current}</strong>. <strong className="font-semibold">{version.available} is available.</strong></span>
                <span className={muted}>{version.notes}</span>
              </span>
              <Actions><Button>How to update</Button></Actions>
            </Row>
            <Row>
              <span className="font-semibold">Cache</span>
              <span className="flex flex-col gap-0.5">
                <span>Saved searches and Source checks.</span>
                <span className={muted}>Clearing keeps your settings. The next play of each title is a little slower.</span>
              </span>
              <Actions>
                <Button ref={clearBtn} onClick={clear} disabled={cleared === 'busy' || loading}>Clear cache</Button>
                <span role="status" aria-live="polite" className="text-[15px]">
                  {cleared === 'busy' && <StateLine tone="checking">Clearing…</StateLine>}
                  {cleared === 'done' && <StateLine tone="ok">Cleared</StateLine>}
                </span>
              </Actions>
            </Row>
          </Table>
        </Sec>
      </div>
    </main>
  );
}
