// PROTOTYPE, throwaway. Direction E: Status, the home page. A verdict band under the mark, then the areas.
import { useState } from 'react';
import clsx from 'clsx';
import { CircleCheck, CircleAlert, CircleX, LoaderCircle, RotateCw } from 'lucide-react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Button, Section, StateLine, card, type Tone } from './ui';

const wrap = 'mx-auto max-w-[1180px] px-4 sm:px-5';

function Band({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const v = verdict(state);
  const [rechecking, setRechecking] = useState(false);
  const tone = v.level === 'ok' ? 'ok' : v.level === 'warn' ? 'warn' : v.level === 'bad' ? 'danger' : 'checking';
  const Icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, checking: LoaderCircle }[tone];
  const bg = { ok: 'bg-[var(--e-ok-soft)]', warn: 'bg-[var(--e-warn-soft)]', danger: 'bg-[var(--e-danger-soft)]', checking: 'bg-[var(--e-raised)]' }[tone];
  const fg = { ok: 'text-[var(--e-ok)]', warn: 'text-[var(--e-warn)]', danger: 'text-[var(--e-danger)]', checking: 'text-[var(--e-text-muted)]' }[tone];
  const failing = indexers.find((i) => i.health === 'failing')!;
  const sub =
    state === 'normal' ? `${failing.name}: ${failing.message}.`
    : state === 'error' ? errors.altmount
    : state === 'empty' ? 'Three short steps: create a login, connect your Usenet provider and an indexer, then install.'
    : 'Asking AltMount, your Usenet provider and each indexer.';

  return (
    <div className={clsx('border-b border-[var(--e-border)]', bg)}>
      <div className={clsx(wrap, 'flex flex-col gap-6 py-9 md:py-12')}>
        <div className="flex max-w-[760px] flex-col gap-3">
          <p className={clsx('flex items-center gap-2 text-[15px] font-semibold', fg)}>
            <Icon aria-hidden size={18} strokeWidth={2.5} className={tone === 'checking' ? 'animate-spin' : ''} />
            {tone === 'ok' ? 'All good' : tone === 'warn' ? (state === 'empty' ? 'Not set up' : 'Needs a look') : tone === 'danger' ? 'Not working' : 'Checking'}
          </p>
          <h1 className="e-display text-[34px] font-bold leading-[1.1] tracking-[-0.01em] md:text-[44px] [text-wrap:balance]">{v.text}</h1>
          <p className="max-w-[64ch] text-[15px] text-[var(--e-text-muted)]">{sub}</p>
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

function Skel({ w, h = 14 }: { w: string; h?: number }) {
  return <span aria-hidden className="e-skel block" style={{ width: w, height: h }} />;
}

export function StatusPage({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const loading = state === 'loading';
  const empty = state === 'empty';
  const [cleared, setCleared] = useState<'idle' | 'busy' | 'done'>('idle');

  return (
    <main>
      <Band state={state} go={go} />
      <div className={clsx(wrap, 'grid grid-cols-1 gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12')}>
        <div className="flex min-w-0 flex-col gap-10">
          <Section title="Connections" aside={!loading && <span className="text-[13px] text-[var(--e-text-muted)]">Checked 2 min ago</span>}>
            <ul className={clsx(card, 'divide-y divide-[var(--e-border)]')} aria-busy={loading}>
              {loading
                ? ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((n) => (
                    <li key={n} className="grid gap-2 px-5 py-4 sm:grid-cols-[180px_1fr]">
                      <span className="font-semibold">{n}</span>
                      <span className="flex flex-col gap-2"><StateLine tone="checking">Checking…</StateLine></span>
                    </li>
                  ))
                : areas(state, go).map((a) => (
                    <li key={a.name} className="grid gap-x-6 gap-y-1 px-5 py-4 sm:grid-cols-[180px_minmax(0,1fr)_auto] sm:items-start">
                      <span className="font-semibold">{a.name}</span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <StateLine tone={a.tone}>{a.state}</StateLine>
                        {a.detail && <span className="text-[13px] text-[var(--e-text-muted)] [overflow-wrap:anywhere]">{a.detail}</span>}
                      </span>
                      {a.action && (
                        <Button kind={a.tone === 'danger' || a.tone === 'warn' || empty ? 'secondary' : 'quiet'} onClick={a.action.on} className="mt-2 justify-self-start sm:mt-0">
                          {a.action.label}
                        </Button>
                      )}
                    </li>
                  ))}
            </ul>
          </Section>

          <Section title="Recent plays" aside={!loading && !empty && <span className="text-[13px] text-[var(--e-text-muted)]">Last 24 hours</span>}>
            <div className={card}>
              {loading ? (
                <div className="flex flex-col gap-4 p-5" aria-hidden>{[70, 55, 62].map((w) => <Skel key={w} w={`${w}%`} />)}</div>
              ) : empty ? (
                <p className="p-5 text-[var(--e-text-muted)]">Nothing played yet. After setup, open a title in your player and choose KaijuFlow ▶ Play; it shows here.</p>
              ) : (
                <ol className="divide-y divide-[var(--e-border)]">
                  {plays.map((p) => (
                    <li key={p.title + p.when} className={clsx('grid gap-x-4 gap-y-0.5 px-5 py-3.5 sm:grid-cols-[72px_minmax(0,1fr)_auto]', p.result === 'failed' && 'bg-[var(--e-danger-soft)]')}>
                      <span className="text-[13px] tabular-nums text-[var(--e-text-muted)] sm:pt-px">{p.when}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{p.title}</span>
                        <span className={clsx('block text-[13px]', p.result === 'failed' ? 'text-[var(--e-danger)]' : 'text-[var(--e-text-muted)]')}>{p.detail}</span>
                      </span>
                      <span className="sm:text-right">
                        {p.result === 'played'
                          ? <StateLine tone="ok" className="text-[13px]">Played in {p.seconds?.toFixed(1)} s</StateLine>
                          : <StateLine tone="danger" className="text-[13px]">Did not play</StateLine>}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Section>
        </div>

        <aside className="flex flex-col gap-10" aria-label="Today and this install">
          <Section title="Today">
            {loading ? <div className="flex flex-col gap-3" aria-hidden><Skel w="60%" h={28} /><Skel w="80%" /></div>
              : empty ? <p className="text-[var(--e-text-muted)]">No plays yet today.</p>
              : (
                <dl className="grid grid-cols-3 gap-4 border-y border-[var(--e-border)] py-4">
                  {[
                    { k: 'Plays', v: String(today.plays) },
                    { k: 'Did not play', v: String(today.failed) },
                    { k: 'Title to video', v: `${today.medianSeconds} s`, note: 'median' },
                  ].map((x) => (
                    <div key={x.k} className="flex flex-col-reverse justify-end gap-1">
                      <dt className="text-[13px] leading-snug text-[var(--e-text-muted)]">{x.k}{x.note && <><br />{x.note}</>}</dt>
                      <dd className="e-display text-[28px] font-bold tabular-nums leading-none">{x.v}</dd>
                    </div>
                  ))}
                </dl>
              )}
          </Section>

          <Section title="Version">
            <div className="flex flex-col gap-2">
              <p>You run <strong className="font-semibold tabular-nums">{version.current}</strong>.</p>
              <p className="rounded-[var(--e-radius-sm)] bg-[var(--e-accent-soft)] px-3.5 py-3 text-[15px]">
                <strong className="font-semibold">{version.available} is available.</strong>{' '}
                <span>{version.notes}</span>
              </p>
              <Button kind="quiet" className="self-start">How to update</Button>
            </div>
          </Section>

          <Section title="Cache">
            <p className="text-[var(--e-text-muted)]">Forgets saved searches and Source checks. Settings stay. The next play of each title is a little slower.</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={() => { setCleared('busy'); setTimeout(() => setCleared('done'), 600); }} disabled={cleared === 'busy' || loading}>Clear cache</Button>
              <span role="status" aria-live="polite">
                {cleared === 'busy' && <StateLine tone="checking">Clearing…</StateLine>}
                {cleared === 'done' && <StateLine tone="ok">Cache cleared</StateLine>}
              </span>
            </div>
          </Section>
        </aside>
      </div>
    </main>
  );
}
