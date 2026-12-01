// PROTOTYPE, throwaway. Status: the verdict, then areas on the left, the selected area's detail on the right.
import { useState, type ReactNode } from 'react';
import { altmount, errors, indexers, plays, provider, titleLookups, today, verdict, version } from '../../shared/fixtures';
import type { Ctx } from './index';
import { Button, MasterList, Skeleton, State, type Tone, Keys } from './ui';

interface Area { id: string; name: string; tone: Tone; words: string }

function areas(state: Ctx['state']): Area[] {
  if (state === 'loading') return ['AltMount', 'Usenet provider', 'Indexers', 'Title lookups', 'Recent plays', 'Today', 'KaijuFlow']
    .map((n, i) => ({ id: ['alt', 'prov', 'ix', 'tl', 'plays', 'today', 'kf'][i], name: n, tone: 'busy' as Tone, words: 'Checking…' }));
  const empty = state === 'empty', err = state === 'error';
  const failing = indexers.filter((x) => x.health === 'failing').length;
  const ok = indexers.filter((x) => x.health === 'ok').length;
  const off = indexers.filter((x) => x.health === 'off').length;
  return [
    { id: 'alt', name: 'AltMount', tone: err ? 'bad' : empty ? 'off' : 'ok', words: err ? 'Not answering' : empty ? 'Starts after setup' : altmount.message },
    { id: 'prov', name: 'Usenet provider', tone: err ? 'bad' : empty ? 'off' : 'ok', words: err ? 'Login failed' : empty ? 'Not set up' : provider.message },
    { id: 'ix', name: 'Indexers', tone: empty ? 'off' : err ? 'bad' : 'warn', words: empty ? 'None yet' : err ? 'Not searched: nothing can play' : `${ok} answering, ${failing} failing, ${off} off` },
    { id: 'tl', name: 'Title lookups', tone: empty ? 'off' : err ? 'bad' : 'ok', words: empty ? 'Not set up' : err ? 'TMDB key not valid' : 'TMDB key works, TVDB not set' },
    { id: 'plays', name: 'Recent plays', tone: empty ? 'off' : 'warn', words: empty ? 'Nothing played yet' : `${plays.length} recent, 1 failed` },
    { id: 'today', name: 'Today', tone: empty ? 'off' : 'ok', words: empty ? 'No plays' : `${today.plays} plays, ${today.failed} failed` },
    { id: 'kf', name: 'KaijuFlow', tone: 'warn', words: `${version.current}, ${version.available} available` },
  ];
}

export function StatusPage(c: Ctx) {
  const list = areas(c.state);
  const v = verdict(c.state);
  const first = c.intent ?? (c.state === 'error' ? 'alt' : c.state === 'empty' ? 'prov' : 'ix');
  const [sel, setSel] = useState(first);
  const area = list.find((a) => a.id === sel) ?? list[0];
  const vTone: Tone = v.level === 'loading' ? 'busy' : v.level === 'ok' ? 'ok' : v.level === 'bad' ? 'bad' : 'warn';

  return (
    <div className="d-split">
      <section className="d-master" aria-labelledby="d-status-h">
        <h1 id="d-status-h" className="d-h1">Status</h1>
        <p className={`d-verdict d-tone-${vTone}`}><State tone={vTone}>{v.text}</State></p>
        {c.state === 'empty' && (
          <p className="d-verdict-act"><Button kind="primary" onClick={() => c.open('Setup')}>Finish setup</Button></p>
        )}
        <MasterList label="Areas" items={list} selected={area.id} onSelect={setSel} render={(a) => (
          <>
            <span className="d-row-name">{a.name}</span>
            <State tone={a.tone}>{a.words}</State>
          </>
        )} />
        <p className="d-pane-hint"><Keys k={['↑', '↓']} /> choose an area, <Keys k={['Tab']} /> into its detail</p>
      </section>
      <section className="d-detail" aria-label={`${area.name} detail`}>
        {c.state === 'loading' ? <><h2 className="d-h2">{area.name}</h2><State tone="busy">Checking {area.name.toLowerCase()}…</State><Skeleton lines={4} /></> :
          <Detail id={area.id} c={c} area={area} />}
      </section>
    </div>
  );
}

function Detail({ id, c, area }: { id: string; c: Ctx; area: Area }) {
  const empty = c.state === 'empty', err = c.state === 'error';
  const [cleared, setCleared] = useState('');
  const head = (extra?: ReactNode) => (
    <div className="d-detail-head"><h2 className="d-h2">{area.name}</h2><State tone={area.tone}>{area.words}</State>{extra}</div>
  );

  if (empty && id !== 'kf') return (
    <>{head()}<p className="d-text">Nothing to show until setup is done. Setup asks for your Usenet provider, a TMDB key and one indexer, and tests each as you save it.</p>
      <div className="d-actions"><Button kind="primary" onClick={() => c.open('Setup')}>Finish setup</Button></div></>
  );

  switch (id) {
    case 'alt': return (
      <>{head()}
        {err ? <div className="d-callout d-tone-bad"><p>{errors.altmount}</p></div> :
          <dl className="d-dl"><dt>State</dt><dd>{altmount.message}</dd><dt>Version</dt><dd>{altmount.version}</dd><dt>How</dt><dd>{altmount.detail}</dd></dl>}
        {err && <div className="d-actions"><Button kind="primary">Check again</Button></div>}
      </>);
    case 'prov': return (
      <>{head()}
        {err && <div className="d-callout d-tone-bad"><p>{errors.provider}</p></div>}
        <dl className="d-dl">
          <dt>Server</dt><dd>{provider.host}, port {provider.port}, TLS on</dd>
          <dt>Username</dt><dd>{provider.username}</dd>
          <dt>Connections</dt><dd><span className="d-num">{provider.kfConnections}</span> of <span className="d-num">{provider.connections}</span> used by KaijuFlow</dd>
        </dl>
        <div className="d-actions"><Button kind={err ? 'primary' : 'plain'} onClick={() => c.open('Usenet')} hint={['G', 'U']}>{err ? 'Fix the password' : 'Edit provider'}</Button></div>
      </>);
    case 'ix': return (
      <>{head()}
        <ul className="d-table" aria-label="Indexers">
          {indexers.map((x) => (
            <li key={x.id} className="d-table-row">
              <span className="d-row-name">{x.name}</span>
              <State tone={err ? 'off' : x.health === 'ok' ? 'ok' : x.health === 'failing' ? 'bad' : 'off'}>{err ? 'Not checked' : x.message}</State>
              {x.health === 'failing' && !err && <Button kind="primary" onClick={() => c.open('Indexers', x.id)}>Fix key</Button>}
            </li>
          ))}
        </ul>
      </>);
    case 'tl': return (
      <>{head()}
        {err && <div className="d-callout d-tone-bad"><p>{errors.tmdb}</p></div>}
        <dl className="d-dl">
          <dt>TMDB</dt><dd>{err ? 'Key not valid' : titleLookups.tmdb.message}</dd>
          <dt>TVDB</dt><dd>{titleLookups.tvdb.message}</dd>
        </dl>
        <div className="d-actions">
          {err ? <Button kind="primary" onClick={() => c.open('Indexers', 'tmdb')}>Fix TMDB key</Button>
            : <Button onClick={() => c.open('Indexers', 'tvdb')}>Add TVDB key</Button>}
        </div>
      </>);
    case 'plays': return (
      <>{head()}
        <ol className="d-plays">
          {plays.map((p, i) => (
            <li key={i} className="d-play">
              <span className="d-num d-muted">{p.when}</span>
              <span className="d-row-name">{p.title}</span>
              {p.result === 'played'
                ? <State tone="ok">Played in <span className="d-num">{p.seconds?.toFixed(1)}</span> s</State>
                : <State tone="bad">Failed</State>}
              <span className="d-play-detail">{p.detail}</span>
            </li>
          ))}
        </ol>
      </>);
    case 'today': return (
      <>{head()}
        <dl className="d-dl">
          <dt>Plays</dt><dd className="d-num">{today.plays}</dd>
          <dt>Failed</dt><dd><span className="d-num">{today.failed}</span>, Perfect Days: no healthy Source</dd>
          <dt>Time to video</dt><dd><span className="d-num">{today.medianSeconds}</span> s, middle of the day’s plays</dd>
        </dl>
      </>);
    default: return (
      <>{head()}
        <dl className="d-dl">
          <dt>Running</dt><dd className="d-num">{version.current}</dd>
          <dt>Available</dt><dd><span className="d-num">{version.available}</span>. {version.notes}</dd>
        </dl>
        <h3 className="d-h3">Cache</h3>
        <p className="d-text">Clearing makes the next search for each title ask the indexers again.</p>
        <div className="d-actions">
          <Button onClick={() => setCleared('Cache cleared.')}>Clear cache</Button>
          <span role="status" className="d-inline-ok">{cleared && <State tone="ok">{cleared}</State>}</span>
        </div>
      </>);
  }
}
