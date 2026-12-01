// PROTOTYPE, throwaway. Direction G: Status. E's verdict band inside the content column, then A-style tables
// that all share one column template (label / state / meta / action), so every edge lines up down the page.
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { CircleCheck, CircleAlert, CircleX, LoaderCircle, RotateCw } from 'lucide-react';
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Button, COLS, Row, Section, StateLine, Table, card, type Tone } from './ui';
import type { Intent } from './index';

function Band({ state, go }: { state: ViewState; go: (s: Screen) => void }) {
  const v = verdict(state);
  const [rechecking, setRechecking] = useState(false);
  const tone = v.level === 'ok' ? 'ok' : v.level === 'warn' ? 'warn' : v.level === 'bad' ? 'danger' : 'checking';
  const Icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, checking: LoaderCircle }[tone];
  const bg = { ok: 'bg-[var(--g-ok-soft)]', warn: 'bg-[var(--g-warn-soft)]', danger: 'bg-[var(--g-danger-soft)]', checking: 'bg-[var(--g-raised)]' }[tone];
  const fg = { ok: 'text-[var(--g-ok)]', warn: 'text-[var(--g-warn)]', danger: 'text-[var(--g-danger)]', checking: 'text-[var(--g-text-muted)]' }[tone];
  const failing = indexers.find((i) => i.health === 'failing')!;
  const sub =
    state === 'normal' ? `${failing.name}: ${failing.message}.`
    : state === 'error' ? errors.altmount
    : state === 'empty' ? 'Three short steps: create a login, connect your Usenet provider and an indexer, then install.'
    : 'Asking AltMount, your Usenet provider and each indexer.';

  return (
    <div className={clsx('flex flex-col gap-6 rounded-[var(--g-radius)] px-6 py-8 sm:px-8 sm:py-10', bg)}>
      <div className="flex max-w-[760px] flex-col gap-3">
        <p className={clsx('flex items-center gap-2 text-[15px] font-semibold', fg)}>
          <Icon aria-hidden size={18} strokeWidth={2.5} className={tone === 'checking' ? 'animate-spin' : ''} />
          {tone === 'ok' ? 'All good' : tone === 'warn' ? (state === 'empty' ? 'Not set up' : 'Needs a look') : tone === 'danger' ? 'Not working' : 'Checking'}
        </p>
        <h1 className="g-display text-[34px] font-bold leading-[1.1] tracking-[-0.01em] md:text-[44px] [text-wrap:balance]">{v.text}</h1>
        <p className="max-w-[64ch] text-[15px] text-[var(--g-text-muted)]">{sub}</p>
      </div>
      {state !== 'loading' && (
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
      )}
    </div>
  );
}

type Area = { name: string; tone: Tone; state: string; detail?: string; checked: string; action?: { label: string; on: () => void } };

function areas(state: ViewState, go: (s: Screen) => void): Area[] {
  const failing = indexers.find((i) => i.health === 'failing')!;
  const on = indexers.filter((i) => i.enabled);
  const ok = on.filter((i) => i.health === 'ok').length;
  if (state === 'empty') return [
    { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}`, checked: 'Just now' },
    { name: 'Usenet provider', tone: 'off', state: 'Not set up', detail: 'KaijuFlow needs your provider to read releases.', checked: '–', action: { label: 'Add provider', on: () => go('connect') } },
    { name: 'Indexers', tone: 'off', state: 'None yet', detail: 'An indexer is where KaijuFlow finds releases.', checked: '–', action: { label: 'Add an indexer', on: () => go('connect') } },
    { name: 'Title lookups', tone: 'off', state: 'TMDB key needed', detail: 'Turns a title into the IDs indexers search by.', checked: '–', action: { label: 'Add TMDB key', on: () => go('connect') } },
  ];
  return [
    state === 'error'
      ? { name: 'AltMount', tone: 'danger', state: 'Not answering', detail: 'Connection refused at http://altmount:8080. It restarts by itself.', checked: 'Just now' }
      : { name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}`, checked: '2 min ago' },
    state === 'error'
      ? { name: 'Usenet provider', tone: 'danger', state: errors.provider, detail: provider.host, checked: 'Just now', action: { label: 'Update password', on: () => go('connect') } }
      : { name: 'Usenet provider', tone: 'ok', state: provider.message, detail: `${provider.host}. KaijuFlow uses ${provider.kfConnections} of them.`, checked: '2 min ago' },
    { name: 'Indexers', tone: 'warn', state: `${ok} answering, 1 failing, ${indexers.length - on.length} off`,
      detail: `${failing.name}: ${failing.message}.`, checked: failing.lastCheck, action: { label: `Fix ${failing.name}`, on: () => go('indexers') } },
    state === 'error'
      ? { name: 'Title lookups', tone: 'danger', state: 'TMDB key not valid', detail: errors.tmdb, checked: 'Just now', action: { label: 'Update TMDB key', on: () => go('indexers') } }
      : { name: 'Title lookups', tone: 'ok', state: `TMDB ${titleLookups.tmdb.message.toLowerCase()}`, detail: `TVDB ${titleLookups.tvdb.message.charAt(0).toLowerCase()}${titleLookups.tvdb.message.slice(1)}.`,
          checked: '2 min ago', action: { label: 'Set up TVDB', on: () => go('indexers') } },
  ];
}

function Skel({ w, h = 14 }: { w: string; h?: number }) {
  return <span aria-hidden className="g-skel block" style={{ width: w, height: h }} />;
}

export function StatusPage({ state, go, intent, done }: { state: ViewState; go: (s: Screen) => void; intent: Intent | null; done: () => void }) {
  const loading = state === 'loading';
  const empty = state === 'empty';
  const [cleared, setCleared] = useState<'idle' | 'busy' | 'done'>('idle');
  const clear = () => { setCleared('busy'); setTimeout(() => setCleared('done'), 600); };
  useEffect(() => { if (intent?.kind === 'clearCache') { done(); clear(); } }, [intent, done]);

  // One primary button per page: the band holds it, so table actions are secondary or quiet.
  return (
    <main className="flex flex-col gap-10">
      <Band state={state} go={go} />

      <Section title="Connections">
        <Table head={['Area', 'State', 'Last check']} label="Connections">
          {loading
            ? ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((n) => (
                <Row key={n} label={n}><StateLine tone="checking">Checking…</StateLine></Row>
              ))
            : areas(state, go).map((a) => (
                <Row key={a.name} label={a.name} bad={a.tone === 'danger'} detail={a.detail} meta={a.checked} metaLabel="Last check"
                  action={a.action && (
                    <Button kind={a.tone === 'ok' ? 'quiet' : 'secondary'} onClick={a.action.on}>{a.action.label}</Button>
                  )}>
                  <StateLine tone={a.tone}>{a.state}</StateLine>
                </Row>
              ))}
        </Table>
      </Section>

      <Section title="Recent plays" aside={!loading && !empty && <span className="text-[13px] text-[var(--g-text-muted)]">Last 24 hours</span>}>
        {loading ? (
          <div className={clsx(card, 'flex flex-col gap-4 p-5')} aria-hidden>{[70, 55, 62].map((w) => <Skel key={w} w={`${w}%`} />)}</div>
        ) : empty ? (
          <div className={clsx(card, 'px-5 py-4 text-[var(--g-text-muted)]')}>Nothing played yet. After setup, open a title in your player and choose KaijuFlow ▶ Play; it shows here.</div>
        ) : (
          <div className={clsx(card, 'overflow-hidden')}>
            {/* Today: three numbers in the same box, equal thirds, E's display figures. */}
            <dl className={clsx('grid grid-cols-3 gap-x-6 border-b border-[var(--g-border)] px-5 py-4', COLS)} aria-label="Today">
              {[
                { k: 'Plays today', v: String(today.plays) },
                { k: 'Did not play', v: String(today.failed) },
                { k: 'Median, title to video', v: `${today.medianSeconds} s` },
              ].map((x, i) => (
                <div key={x.k} className={clsx('flex flex-col-reverse justify-end gap-1', i === 2 && 'sm:col-span-2')}>
                  <dt className="text-[13px] leading-snug text-[var(--g-text-muted)]">{x.k}</dt>
                  <dd className="g-display text-[28px] font-bold tabular-nums leading-none">{x.v}</dd>
                </div>
              ))}
            </dl>
            <div role="table" aria-label="Recent plays">
              <div role="rowgroup" className="divide-y divide-[var(--g-border)]">
                {plays.map((p) => (
                  <Row key={p.title + p.when} label={p.title} bad={p.result === 'failed'} detail={p.detail} meta={p.when} metaLabel="When">
                    {p.result === 'played'
                      ? <StateLine tone="ok">Played in {p.seconds?.toFixed(1)} s</StateLine>
                      : <StateLine tone="danger">Did not play</StateLine>}
                  </Row>
                ))}
              </div>
            </div>
          </div>
        )}
      </Section>

      <Section title="This install">
        <Table label="This install">
          <Row label="Version" detail={version.notes} meta={undefined}
            action={<Button kind="quiet">How to update</Button>}>
            <span>You run <strong className="font-semibold tabular-nums">{version.current}</strong>. <strong className="font-semibold text-[var(--g-accent-text)]">{version.available} is available.</strong></span>
          </Row>
          <Row label="Cache" detail="Clearing keeps your settings. The next play of each title is a little slower."
            action={<Button onClick={clear} disabled={cleared === 'busy' || loading}>Clear cache</Button>}>
            <span role="status" aria-live="polite">
              {cleared === 'idle' && <span>Saved searches and Source checks</span>}
              {cleared === 'busy' && <StateLine tone="checking">Clearing…</StateLine>}
              {cleared === 'done' && <StateLine tone="ok">Cache cleared</StateLine>}
            </span>
          </Row>
        </Table>
      </Section>
    </main>
  );
}
