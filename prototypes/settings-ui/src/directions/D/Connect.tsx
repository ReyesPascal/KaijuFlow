// PROTOTYPE, throwaway. Setup step 2 of 3, "Connect": the steps on the left (a real sequence, so numbered),
// the four blocks on the right in order. Each block saves with a test and says the result in words.
import { useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { errors, provider } from '../../shared/fixtures';
import type { Preset } from '../../shared/types';
import type { Ctx } from './index';
import { Button, Field, Keys, MOD, Skeleton, State, TestResult, useTest } from './ui';
import { PresetPicker } from './Presets';
import { NewIndexerForm, TmdbForm, TvdbForm } from './Indexers';

const TASKS = [
  { id: 'c-prov', name: 'Usenet provider' },
  { id: 'c-tmdb', name: 'TMDB key' },
  { id: 'c-ix', name: 'First indexer' },
  { id: 'c-tvdb', name: 'TVDB key', optional: true },
];

export function ConnectPage(c: Ctx) {
  const normal = c.state === 'normal';
  const [cur, setCur] = useState('c-prov');
  const [msg, setMsg] = useState('');

  const jump = (id: string) => {
    setCur(id);
    const h = document.getElementById(`${id}-h`);
    h?.scrollIntoView({ block: 'start' });
    h?.focus();
  };

  if (c.state === 'loading') return (
    <div className="d-split">
      <section className="d-master"><h1 className="d-h1">Setup</h1><State tone="busy">Loading your setup…</State><Skeleton lines={4} /></section>
      <section className="d-detail"><Skeleton lines={8} /></section>
    </div>
  );

  const providerDone = normal;
  const words = (id: string) => id === 'c-prov' ? (providerDone ? 'Works' : c.state === 'error' ? 'Login failed' : 'To do')
    : id === 'c-tvdb' ? 'Optional' : 'To do';

  return (
    <div className="d-split">
      <nav className="d-master" aria-labelledby="d-setup-h">
        <h1 id="d-setup-h" className="d-h1">Setup</h1>
        <p className="d-muted">Step 2 of 3. You can leave and come back; what is saved stays.</p>
        <ol className="d-steplist">
          <li className="d-step d-step-done">
            <span className="d-step-n" aria-hidden><Check size={12} strokeWidth={3} /></span>
            <span className="d-row-name">Create login</span><State tone="ok">Done</State>
          </li>
          <li className="d-step d-step-now">
            <span className="d-step-n" aria-hidden>2</span>
            <span className="d-row-name">Connect</span><span className="d-now">Now</span>
            <ul className="d-subtasks" aria-label="Connect tasks">
              {TASKS.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}-h`} className="d-row d-row-sub" aria-current={cur === t.id ? 'step' : undefined}
                    onClick={(e) => { e.preventDefault(); jump(t.id); }}>
                    <span className="d-row-name">{t.name}</span>
                    <State tone={words(t.id) === 'Works' ? 'ok' : words(t.id) === 'Login failed' ? 'bad' : 'off'}>{words(t.id)}</State>
                  </a>
                </li>
              ))}
            </ul>
          </li>
          <li className="d-step d-step-locked">
            <span className="d-step-n" aria-hidden><Lock size={12} strokeWidth={2.5} /></span>
            <span className="d-row-name">Try it and install</span><span className="d-muted">Locked</span>
            <p className="d-step-why">Opens when the Usenet provider, the TMDB key and one indexer all pass their test.</p>
          </li>
        </ol>
      </nav>

      <div className="d-detail d-connect">
        <Block id="c-prov" title="Usenet provider" lead="The news server your videos come from. KaijuFlow passes it to AltMount for you.">
          <ProviderForm c={c} />
        </Block>
        <Block id="c-tmdb" title="TMDB key" lead="Needed. KaijuFlow uses TMDB to turn a film or show into the titles indexers know it by.">
          <TmdbForm c={c} idPrefix="d-c-tmdb" />
        </Block>
        <Block id="c-ix" title="First indexer" lead="Where KaijuFlow searches. Pick yours; the address is filled in, so only the key is needed. More can be added later.">
          <FirstIndexer c={c} />
        </Block>
        <Block id="c-tvdb" title="TVDB key" optional>
          <TvdbForm idPrefix="d-c-tvdb" />
        </Block>

        <div className="d-next">
          <Button kind="primary" onClick={() => setMsg('Still needed: ' + [!providerDone && 'Usenet provider', 'TMDB key', 'first indexer'].filter(Boolean).join(', ') + '.')}>
            Next: Try it and install
          </Button>
          <p role="status" className="d-text">{msg && <State tone="warn">{msg}</State>}</p>
        </div>
      </div>
    </div>
  );
}

function Block({ id, title, lead, optional, children }: { id: string; title: string; lead?: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <section className="d-block" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} tabIndex={-1} className="d-h2">{title}{optional && <span className="d-optional">Optional</span>}</h2>
      {lead && <p className="d-text">{lead}</p>}
      {children}
    </section>
  );
}

function ProviderForm({ c }: { c: Ctx }) {
  const pre = c.state !== 'empty';
  const [v, setV] = useState({
    host: pre ? provider.host : '', port: pre ? String(provider.port) : '563', tls: true,
    user: pre ? provider.username : '', pass: pre ? 'hunter22hunter' : '', conns: pre ? String(provider.connections) : '20',
  });
  const t = useTest();
  const initial = c.state === 'normal' ? { phase: 'ok', text: provider.message } : c.state === 'error' ? { phase: 'bad', text: errors.provider } : null;
  const [first, setFirst] = useState(initial);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: k === 'tls' ? e.target.checked : e.target.value });
  const save = () => {
    setFirst(null);
    t.run(() => c.state === 'error' ? { ok: false, text: errors.provider }
      : !v.host || !v.user || !v.pass ? { ok: false, text: 'Fill in the server, username and password first.' }
      : { ok: true, text: provider.message });
  };
  const shown = first ?? t;
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}
      onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); save(); } }}>
      <div className="d-fields d-fields-prov">
        <Field id="d-p-host" label="Server"><input id="d-p-host" className="d-input" value={v.host} onChange={set('host')} placeholder="news.your-provider.com" spellCheck={false} /></Field>
        <Field id="d-p-port" label="Port"><input id="d-p-port" className="d-input" value={v.port} onChange={set('port')} inputMode="numeric" /></Field>
        <div className="d-field d-field-check">
          <label className="d-check"><input type="checkbox" checked={v.tls} onChange={set('tls')} /> Use TLS (encrypted)</label>
        </div>
        <Field id="d-p-user" label="Username"><input id="d-p-user" className="d-input" value={v.user} onChange={set('user')} autoComplete="username" spellCheck={false} /></Field>
        <Field id="d-p-pass" label="Password"><input id="d-p-pass" type="password" className="d-input" value={v.pass} onChange={set('pass')} autoComplete="current-password"
          aria-invalid={shown.phase === 'bad' ? true : undefined} /></Field>
        <Field id="d-p-conns" label="Connections" hint="Your plan’s limit. KaijuFlow uses a few.">
          <input id="d-p-conns" className="d-input" value={v.conns} onChange={set('conns')} inputMode="numeric" aria-describedby="d-p-conns-hint" />
        </Field>
      </div>
      <div className="d-actions"><Button kind="primary" type="submit" hint={[MOD, '↵']}>Save and test</Button></div>
      <TestResult phase={shown.phase} text={shown.text} />
    </form>
  );
}

function FirstIndexer({ c }: { c: Ctx }) {
  const [picked, setPicked] = useState<Preset | 'manual' | null>(null);
  return picked === null
    ? <><PresetPicker idPrefix="d-c-ix" onPick={setPicked} onManual={() => setPicked('manual')} />
        <p className="d-pane-hint">Type to filter, <Keys k={['↑', '↓']} /> to move, <Keys k={['↵']} /> to pick</p></>
    : <NewIndexerForm c={c} preset={picked} back={() => setPicked(null)} idPrefix="d-c-new" />;
}
