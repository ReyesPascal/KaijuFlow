// PROTOTYPE, throwaway. Variant J: Status. E's verdict band inside the content, then the same card on a strict grid:
// four connection cards (2 × 2), Recent plays with today's numbers (one card the width of the grid), Version and Cache (2 × 1).
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Meter } from '@base-ui/react/meter';
import { CircleCheck, CircleAlert, CircleX, LoaderCircle, RotateCw } from 'lucide-react';
import type { ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import { Button, Card, Section, StateLine, grid, wrap, type Tone } from './ui';
import type { Target } from './Search';
import type { Intent } from './index';

function Band({ state, open }: { state: ViewState; open: (t: Target) => void }) {
  const v = verdict(state);
  const [rechecking, setRechecking] = useState(false);
  const tone = v.level === 'ok' ? 'ok' : v.level === 'warn' ? 'warn' : v.level === 'bad' ? 'danger' : 'checking';
  const Icon = { ok: CircleCheck, warn: CircleAlert, danger: CircleX, checking: LoaderCircle }[tone];
  const bg = { ok: 'bg-[var(--j-ok-soft)]', warn: 'bg-[var(--j-warn-soft)]', danger: 'bg-[var(--j-danger-soft)]', checking: 'bg-[var(--j-raised)]' }[tone];
  const fg = { ok: 'text-[var(--j-ok)]', warn: 'text-[var(--j-warn)]', danger: 'text-[var(--j-danger)]', checking: 'text-[var(--j-text-muted)]' }[tone];
  const failing = indexers.find((i) => i.health === 'failing')!;
  const sub =
    state === 'normal' ? `${failing.name}: ${failing.message}.`
    : state === 'error' ? errors.altmount
    : state === 'empty' ? 'Three short steps: create a login, connect your Usenet provider and an indexer, then install.'
    : 'Asking AltMount, your Usenet provider and each indexer.';

  return (
    <div className={clsx('border-b border-[var(--j-border)]', bg)}>
      <div className={clsx(wrap, 'flex flex-col gap-6 py-10')}>
        <div className="flex max-w-[760px] flex-col gap-3">
          <p className={clsx('flex items-center gap-2 text-[15px] font-semibold', fg)}>
            <Icon aria-hidden size={18} strokeWidth={2.5} className={tone === 'checking' ? 'animate-spin' : ''} />
            {tone === 'ok' ? 'All good' : tone === 'warn' ? (state === 'empty' ? 'Not set up' : 'Needs a look') : tone === 'danger' ? 'Not working' : 'Checking'}
          </p>
          <h1 className="j-display text-[34px] font-bold leading-[1.1] tracking-[-0.01em] md:text-[44px] [text-wrap:balance]">{v.text}</h1>
          <p className="max-w-[64ch] text-[15px] text-[var(--j-text-muted)]">{sub}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {state === 'normal' && <Button kind="primary" onClick={() => open({ page: 'Indexers', at: failing.id })}>Fix {failing.name}</Button>}
          {state === 'empty' && <Button kind="primary" onClick={() => open({ page: 'Setup' })}>Finish setup</Button>}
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

/** A usage meter: label left, "used of limit" right, bar under. */
export function Usage({ label, used, limit }: { label: string; used?: number; limit?: number }) {
  if (used === undefined || !limit) {
    return (
      <div className="flex flex-col gap-1.5 text-[13px]">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[var(--j-text-muted)]">{label}</span>
          <span className="text-[var(--j-text-muted)]">{used === undefined ? 'Not reported' : `${used}, no limit reported`}</span>
        </div>
        <span aria-hidden className="h-1.5 rounded-full border border-dashed border-[var(--j-border)]" />
      </div>
    );
  }
  const pct = used / limit;
  return (
    <Meter.Root value={used} max={limit} className="flex flex-col gap-1.5" aria-valuetext={`${used} of ${limit}`}>
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <Meter.Label className="text-[var(--j-text-muted)]">{label}</Meter.Label>
        <span className="tabular-nums"><strong className="font-semibold">{used}</strong> <span className="text-[var(--j-text-muted)]">of {limit}</span></span>
      </div>
      <Meter.Track className="h-1.5 overflow-hidden rounded-full bg-[var(--j-sunken)]">
        <Meter.Indicator className={clsx('h-full rounded-full', pct > 0.8 ? 'bg-[var(--j-warn)]' : 'bg-[var(--j-accent-text)]')} />
      </Meter.Track>
    </Meter.Root>
  );
}

type Area = { id: string; name: string; tone: Tone; state: string; detail: string; meter?: React.ReactNode; action?: { label: string; to: Target; strong?: boolean } };

function areas(state: ViewState): Area[] {
  const failing = indexers.find((i) => i.health === 'failing')!;
  const on = indexers.filter((i) => i.enabled);
  const ok = on.filter((i) => i.health === 'ok').length;
  const conns = <Usage label="Connections KaijuFlow uses" used={provider.kfConnections} limit={provider.connections} />;
  if (state === 'loading') return ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups'].map((n) => ({ id: n, name: n, tone: 'checking' as Tone, state: 'Checking…', detail: '' }));
  if (state === 'empty') return [
    { id: 'alt', name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}` },
    { id: 'prov', name: 'Usenet provider', tone: 'off', state: 'Not set up', detail: 'KaijuFlow needs your provider to read releases.', action: { label: 'Add provider', to: { page: 'Setup', at: 'provider' }, strong: true } },
    { id: 'ix', name: 'Indexers', tone: 'off', state: 'None yet', detail: 'An indexer is where KaijuFlow finds releases.', action: { label: 'Add an indexer', to: { page: 'Setup', at: 'indexer' }, strong: true } },
    { id: 'tl', name: 'Title lookups', tone: 'off', state: 'TMDB key needed', detail: 'Turns a title into the IDs indexers search by.', action: { label: 'Add TMDB key', to: { page: 'Setup', at: 'tmdb' }, strong: true } },
  ];
  const err = state === 'error';
  return [
    err ? { id: 'alt', name: 'AltMount', tone: 'danger', state: 'Not answering', detail: 'Connection refused at http://altmount:8080. It restarts by itself; if this stays, restart KaijuFlow.' }
      : { id: 'alt', name: 'AltMount', tone: 'ok', state: altmount.message, detail: `${altmount.version}. ${altmount.detail}` },
    err ? { id: 'prov', name: 'Usenet provider', tone: 'danger', state: errors.provider, detail: provider.host, action: { label: 'Update password', to: { page: 'Setup', at: 'provider' }, strong: true } }
      : { id: 'prov', name: 'Usenet provider', tone: 'ok', state: provider.message, detail: provider.host, meter: conns, action: { label: 'Edit', to: { page: 'Usenet' } } },
    { id: 'ix', name: 'Indexers', tone: 'warn', state: `${ok} answering, 1 failing, ${indexers.length - on.length} off`,
      detail: `${failing.name}: ${failing.message}.`, action: { label: `Fix ${failing.name}`, to: { page: 'Indexers', at: failing.id }, strong: true } },
    err ? { id: 'tl', name: 'Title lookups', tone: 'danger', state: 'TMDB key not valid', detail: errors.tmdb, action: { label: 'Update TMDB key', to: { page: 'Indexers', at: 'tmdb' }, strong: true } }
      : { id: 'tl', name: 'Title lookups', tone: 'ok', state: `TMDB ${titleLookups.tmdb.message.toLowerCase()}`, detail: `TVDB ${titleLookups.tvdb.message.charAt(0).toLowerCase()}${titleLookups.tvdb.message.slice(1)}.`,
          action: { label: 'Set up TVDB', to: { page: 'Indexers', at: 'tvdb' } } },
  ];
}

const Skel = ({ w, h = 14 }: { w: string; h?: number }) => <span aria-hidden className="j-skel block" style={{ width: w, height: h }} />;

export function StatusPage({ state, open, intent }: { state: ViewState; open: (t: Target) => void; intent: Intent }) {
  const loading = state === 'loading';
  const empty = state === 'empty';
  const [cleared, setCleared] = useState<'idle' | 'busy' | 'done'>('idle');

  useEffect(() => {
    if (!intent) return;
    const el = document.getElementById(intent.at === 'cache' ? 'j-clear' : 'j-card-version');
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  }, [intent]);

  return (
    <>
      <Band state={state} open={open} />
      <div className={clsx(wrap, 'flex flex-col gap-10 py-10')}>
        <Section title="Connections" aside={!loading && <span className="text-[13px] text-[var(--j-text-muted)]">Checked 2 min ago</span>}>
          <div className={grid} aria-busy={loading}>
            {areas(state).map((a) => (
              <Card key={a.id} title={a.name} tone={a.tone === 'danger' ? 'danger' : undefined}
                state={<StateLine tone={a.tone}>{a.state}</StateLine>}
                note={loading ? 'Checking…' : a.id === 'ix' ? 'Last check 5 min ago' : 'Last check 2 min ago'}
                action={a.action && (
                  <Button kind={a.action.strong ? 'secondary' : 'quiet'} onClick={() => open(a.action!.to)}>{a.action.label}</Button>
                )}>
                {loading ? <div className="flex flex-col gap-2"><Skel w="80%" /><Skel w="55%" /></div> : (
                  <>
                    <p className="text-[13px] text-[var(--j-text-muted)] [overflow-wrap:anywhere]">{a.detail}</p>
                    {a.meter && <div className="mt-auto pt-1">{a.meter}</div>}
                  </>
                )}
              </Card>
            ))}
          </div>
        </Section>

        <Section title="Recent plays">
          <Card title="Last 24 hours" as="section"
            state={loading ? <StateLine tone="checking">Checking…</StateLine> : empty ? <StateLine tone="off">No plays yet</StateLine>
              : <StateLine tone="warn">{today.plays} plays today, {today.failed} did not play</StateLine>}>
            {loading ? <div className="flex flex-col gap-3" aria-hidden>{[70, 55, 62].map((w) => <Skel key={w} w={`${w}%`} />)}</div>
              : empty ? <p className="text-[var(--j-text-muted)]">After setup, open a title in your player and choose KaijuFlow ▶ Play; it shows here.</p>
              : (
                <>
                  <dl className="grid grid-cols-3 gap-4 border-y border-[var(--j-border)] py-4 lg:grid-cols-[repeat(3,minmax(0,1fr))_2fr]">
                    {[
                      { k: 'Plays', v: String(today.plays) },
                      { k: 'Did not play', v: String(today.failed) },
                      { k: 'Title to video, median', v: `${today.medianSeconds} s` },
                    ].map((x) => (
                      <div key={x.k} className="flex flex-col-reverse justify-end gap-1">
                        <dt className="text-[13px] leading-snug text-[var(--j-text-muted)]">{x.k}</dt>
                        <dd className="j-display text-[28px] font-bold tabular-nums leading-none">{x.v}</dd>
                      </div>
                    ))}
                  </dl>
                  <ol className="divide-y divide-[var(--j-border)]" aria-label="Plays, newest first">
                    {plays.map((p) => (
                      <li key={p.title + p.when} className={clsx('-mx-5 grid gap-x-4 gap-y-0.5 px-5 py-3 sm:grid-cols-[88px_minmax(0,1fr)_160px]', p.result === 'failed' && 'bg-[var(--j-danger-soft)]')}>
                        <span className="text-[13px] tabular-nums text-[var(--j-text-muted)] sm:pt-px">{p.when}</span>
                        <span className="min-w-0">
                          <span className="block font-semibold">{p.title}</span>
                          <span className={clsx('block text-[13px]', p.result === 'failed' ? 'text-[var(--j-danger)]' : 'text-[var(--j-text-muted)]')}>{p.detail}</span>
                        </span>
                        <span className="sm:justify-self-end">
                          {p.result === 'played'
                            ? <StateLine tone="ok" className="text-[13px]">Played in {p.seconds?.toFixed(1)} s</StateLine>
                            : <StateLine tone="danger" className="text-[13px]">Did not play</StateLine>}
                        </span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
          </Card>
        </Section>

        <Section title="This install">
          <div className={grid}>
            <Card id="j-card-version" title="Version"
              state={<StateLine tone="warn">{version.available} is available</StateLine>}
              note={<>You run <span className="tabular-nums">{version.current}</span></>}
              action={<Button kind="quiet">How to update</Button>}>
              <p className="text-[13px] text-[var(--j-text-muted)]">{version.notes}</p>
            </Card>
            <Card title="Cache"
              state={<span role="status" aria-live="polite">
                {cleared === 'busy' ? <StateLine tone="checking">Clearing…</StateLine>
                  : cleared === 'done' ? <StateLine tone="ok">Cache cleared</StateLine>
                  : <StateLine tone="off">Saved searches and Source checks</StateLine>}
              </span>}
              note="Settings stay"
              action={<Button id="j-clear" onClick={() => { setCleared('busy'); setTimeout(() => setCleared('done'), 600); }} disabled={cleared === 'busy' || loading}>Clear cache</Button>}>
              <p className="text-[13px] text-[var(--j-text-muted)]">Clearing forgets them. The next play of each title is a little slower.</p>
            </Card>
          </div>
        </Section>
      </div>
    </>
  );
}
