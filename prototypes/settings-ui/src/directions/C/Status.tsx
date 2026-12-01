// PROTOTYPE, throwaway. Direction C: Status, the home page. One sentence, then short sections.
import type { Screen, ViewState } from '../../shared/types';
import { altmount, errors, indexers, plays, provider, today, verdict, version, pages } from '../../shared/fixtures';
import { Tag, useFakeSave, type Tone } from './ui';

type Page = (typeof pages)[number];
const levelWord = { ok: 'All good', warn: 'Needs a look', bad: 'Not working', loading: 'Checking' } as const;

export function Status({ state, go, openPage }: { state: ViewState; go: (s: Screen) => void; openPage: (p: Page) => void }) {
  const v = verdict(state);
  const loading = state === 'loading';
  const error = state === 'error';
  const failing = indexers.find((i) => i.health === 'failing');
  const answering = indexers.filter((i) => i.enabled && i.health === 'ok').length;
  const off = indexers.filter((i) => !i.enabled).length;

  return (
    <>
      <div className="c-verdict" data-level={v.level}>
        <h1 className="c-lead"><span className="c-sr">{levelWord[v.level]}: </span>{v.text}</h1>
        {state === 'normal' && failing && (
          <p className="c-lead-after">
            {failing.name} cannot log in: {failing.message.replace(/^Login failed: /, '')}.{' '}
            <button type="button" className="c-linkbtn" onClick={() => go('indexers')}>Fix {failing.name}</button>
          </p>
        )}
        {error && <p className="c-lead-after">{errors.altmount}</p>}
        {state === 'empty' && (
          <p className="c-lead-after">Setup has three steps. You have done the first.</p>
        )}
      </div>

      {state === 'empty' ? <EmptySetup go={go} /> : (
        <>
          <h2 className="c-h2">Connections</h2>
          <dl className="c-summary">
            <Row label="AltMount" tone={loading ? 'plain' : error ? 'bad' : 'ok'}
              word={loading ? 'Checking…' : error ? 'Not answering' : altmount.message}
              detail={loading ? undefined : error ? 'Nothing can play until it answers.' : `${altmount.version}. ${altmount.detail}`} />
            <Row label="Usenet provider" tone={loading ? 'plain' : error ? 'bad' : 'ok'}
              word={loading ? 'Checking…' : error ? 'Login failed' : 'Connected'}
              detail={loading ? undefined : error ? `The server rejected the password. Server: ${provider.host}` : `${provider.message.replace(/^Connected, /, '').replace(/^./, (c) => c.toUpperCase())}. Server: ${provider.host}`}
              action={error ? <button type="button" className="c-linkbtn" onClick={() => openPage('Usenet')}>Change login</button> : undefined} />
            <Row label="Indexers" tone={loading ? 'plain' : 'warn'}
              word={loading ? 'Checking…' : `${answering} answering, 1 failing`}
              detail={loading ? undefined : `${failing?.name} cannot log in. ${off} switched off.`}
              action={error ? <button type="button" className="c-linkbtn" onClick={() => go('indexers')}>Fix {failing?.name}</button> : undefined} />
            <Row label="Title lookups" tone={loading ? 'plain' : error ? 'bad' : 'ok'}
              word={loading ? 'Checking…' : error ? 'TMDB key rejected' : 'TMDB key works'}
              detail={loading ? undefined : error ? errors.tmdb : 'TVDB key not set. Optional: finds more TV releases.'}
              action={error ? <button type="button" className="c-linkbtn" onClick={() => go('indexers')}>Change key</button> : undefined} />
          </dl>

          <h2 className="c-h2">Today</h2>
          {loading ? <p className="c-p c-muted">Counting today’s plays…</p> : (
            <p className="c-p">
              {today.plays} plays, {today.failed} did not play. Half of them started within {today.medianSeconds} seconds of pressing Play.
            </p>
          )}

          <h2 className="c-h2">Recent plays</h2>
          {loading ? <p className="c-p c-muted">Loading recent plays…</p> : (
            <ul className="c-plays">
              {plays.map((p) => (
                <li className="c-play" key={p.title + p.when}>
                  <span className="c-play-when">{p.when}</span>
                  <div className="c-play-top">
                    <span className="c-play-title">{p.title}</span>
                    {p.result === 'played'
                      ? <span className="c-muted">Played in {p.seconds} s</span>
                      : <Tag tone="bad">Did not play</Tag>}
                  </div>
                  <p className="c-play-detail">{p.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <About cache={state !== 'empty'} />
    </>
  );
}

function Row({ label, word, detail, tone, action }: { label: string; word: string; detail?: string; tone: Tone; action?: React.ReactNode }) {
  return (
    <div className="c-summary-row">
      <dt>{label}</dt>
      <dd>
        <div className="c-value-line"><Tag tone={tone}>{word}</Tag></div>
        {detail && <div className="c-muted c-small" style={{ marginTop: 4 }}>{detail}</div>}
      </dd>
      <dd className="c-act">{action}</dd>
    </div>
  );
}

function EmptySetup({ go }: { go: (s: Screen) => void }) {
  return (
    <>
      <h2 className="c-h2">Setup</h2>
      <ol className="c-tasks" aria-label="Setup steps">
        <li className="c-task"><span className="c-task-name">1. Create login</span><Tag tone="ok">Completed</Tag></li>
        <li className="c-task">
          <a className="c-task-name" href="#" onClick={(e) => { e.preventDefault(); go('connect'); }}>2. Connect</a>
          <Tag>Not started</Tag>
          <p className="c-task-why">Usenet provider, TMDB key and your first indexer.</p>
        </li>
        <li className="c-task">
          <span className="c-task-name">3. Try it and install</span><Tag>Cannot start yet</Tag>
          <p className="c-task-why">Opens once step 2 is done.</p>
        </li>
      </ol>
      <div className="c-row-actions">
        <button type="button" className="c-btn c-btn-primary" onClick={() => go('connect')}>Continue setup</button>
      </div>
    </>
  );
}

function About({ cache }: { cache: boolean }) {
  const [s, run] = useFakeSave();
  return (
    <>
      <h2 className="c-h2">This KaijuFlow</h2>
      <p className="c-p">
        Version {version.current}. <Tag tone="warn">{version.available} available</Tag>
      </p>
      <p className="c-p c-muted c-small">{version.available}: {version.notes}</p>
      {cache && <>
      <p className="c-p" style={{ marginTop: 24 }}>
        Clearing the cache makes KaijuFlow forget what it remembers about Sources. Your settings are kept.
      </p>
      <div className="c-row-actions" style={{ marginTop: 8 }}>
        <button type="button" className="c-btn c-btn-secondary" aria-busy={s.phase === 'saving'}
          onClick={() => run(() => ({ phase: 'ok' }))}>
          {s.phase === 'saving' ? 'Clearing…' : 'Clear cache'}
        </button>
        <span role="status" aria-live="polite">{s.phase === 'ok' && <span className="c-muted">Cache cleared.</span>}</span>
      </div>
      </>}
    </>
  );
}
