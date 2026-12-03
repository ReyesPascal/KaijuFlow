// Setup step 3, Try it and install (#328): locked with its reason in words until the provider, the TMDB key and an
// indexer have passed. Once open, KaijuFlow searches a well-known title by itself and says what it found and whether
// the top Source checked healthy; Finish setup ends on the Install page with the manifest link.
// On an installed laptop whose desktop sleeps by itself when plugged in (the install found it, #569), its Install
// block says in one line how to turn that off.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Block, MainAndRail, PageHead, box, row } from '@/components/layout';
import { Button, StateLine } from '@/components/form';
import { useAuth } from '@/auth/auth';
import { SignInForm } from '@/auth/SignIn';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { SetupRail } from './SetupRail';
import { useSetupState } from './useSetupState';
import { lockReason } from './lock';

interface TryResult {
  title: string;
  found: number;
  top?: { title: string; indexer?: string; healthy: boolean; message: string };
  ok: boolean;
  message: string;
}

type Run = { phase: 'busy' } | { phase: 'done'; result: TryResult } | { phase: 'failed'; text: string };

/** A label and its value on one row, the label column as wide as on Status. */
function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={cn(row, 'grid grid-cols-1 items-start gap-x-4 gap-y-0.5 sm:grid-cols-[128px_minmax(0,1fr)]')}>
      <dt className="pt-px text-[13px] font-semibold text-text-muted">{label}</dt>
      <dd className="m-0 min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** The step while it is locked: the reason, and the way back to Connect. */
export function Locked({ reason, children, to = '/setup/connect', toLabel = 'Go to Connect' }: { reason: string; children?: ReactNode; to?: string; toLabel?: string }) {
  const navigate = useNavigate();
  return (
    <Block title="Locked" note={to === '/setup/connect' ? 'Needs Connect' : 'Needs a login'}>
      <div className="flex flex-col gap-3 px-4 py-3">
        <p className="m-0 font-semibold">{reason}</p>
        {children}
        <Button kind="primary" className="self-start" onClick={() => navigate(to)}>
          {toLabel}
        </Button>
      </div>
    </Block>
  );
}

function TryIt({ run, again }: { run: Run; again: () => void }) {
  const r = run.phase === 'done' ? run.result : null;
  return (
    <Block title="Try it" note="KaijuFlow searches a well-known title by itself">
      <dl className="m-0">
        <Line label="Searched">{r?.title ?? 'The Matrix (1999)'}</Line>
        <Line label="Found">{r ? `${r.found} Source${r.found === 1 ? '' : 's'}` : '…'}</Line>
        {r?.top && (
          <>
            <Line label="Top Source">
              {r.top.title}
              {r.top.indexer && <span className="text-[13px] whitespace-nowrap text-text-muted"> · {r.top.indexer}</span>}
            </Line>
            <Line label="Its check">
              <StateLine tone={r.top.healthy ? 'ok' : 'danger'}>{r.top.healthy ? 'Healthy' : 'Did not pass'}</StateLine>
            </Line>
          </>
        )}
      </dl>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-raised px-4 py-2.5">
        <div role="status" aria-live="polite" className="min-h-6 min-w-0 flex-1">
          {run.phase === 'busy' && <StateLine tone="checking">Searching and checking the top Source…</StateLine>}
          {r && <StateLine tone={r.ok ? 'ok' : 'warn'}>{r.message}</StateLine>}
          {run.phase === 'failed' && <StateLine tone="danger">{run.text}</StateLine>}
        </div>
        {run.phase !== 'busy' && (
          <Button kind="quiet" onClick={again}>
            Try again
          </Button>
        )}
      </div>
    </Block>
  );
}

export function TryItStep() {
  const { status } = useAuth();
  const { state, error } = useSetupState();
  const navigate = useNavigate();
  const [run, setRun] = useState<Run | null>(null);
  const [finishing, setFinishing] = useState<string | null>(null);
  const unlocked = !!state?.installUnlocked;

  const go = useCallback(() => {
    setRun({ phase: 'busy' });
    void api<TryResult & { message?: string }>('/api/setup/try', { method: 'POST' }).then((reply) => {
      if (reply.status === 200) setRun({ phase: 'done', result: reply.body });
      else setRun({ phase: 'failed', text: reply.body?.message ?? `KaijuFlow answered ${reply.status}. Try again.` });
    });
  }, []);
  // It tries by itself as soon as the step is open.
  useEffect(() => {
    if (unlocked && run === null) go();
  }, [unlocked, run, go]);

  const finish = () => {
    setFinishing('busy');
    void api<{ message?: string }>('/api/setup/finish', { method: 'POST' }).then((reply) => {
      if (reply.status === 200) navigate('/install');
      else setFinishing(reply.body?.message ?? `KaijuFlow answered ${reply.status}. Try again.`);
    });
  };

  if (status === 'setup_required') return <Navigate to="/setup/login" replace />;
  const reason = state && lockReason(state);
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Try it and install" sub="Setup, step 3 of 3. See KaijuFlow find and check a release, then add it to your player." />
      <MainAndRail
        main={
          status === 'login_required' ? (
            <section aria-label="Sign in" className={cn(box, 'overflow-hidden')}>
              <p className="m-0 px-4 pt-4">Sign in with this KaijuFlow's login to go on with setup.</p>
              <SignInForm />
            </section>
          ) : status === 'unreachable' ? (
            <StateLine tone="danger">KaijuFlow didn't answer. Check it is running, then reload this page.</StateLine>
          ) : error ? (
            <StateLine tone="danger">{error}</StateLine>
          ) : !state ? null : reason ? (
            <Locked reason={reason}>
              <p className="m-0 text-text-muted">
                Try it and install opens when the Usenet provider, the TMDB key and an indexer have passed their tests, so
                the KaijuFlow you install can play.
              </p>
            </Locked>
          ) : (
            <>
              {run && <TryIt run={run} again={go} />}
              <Block title="Install" note="The last step">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                  <p className="m-0 min-w-0 flex-1">The Install page gives you the link to add KaijuFlow to your player.</p>
                  <Button kind="primary" disabled={finishing === 'busy' || run?.phase === 'busy'} onClick={finish}>
                    Finish setup
                  </Button>
                </div>
                {state.desktopSleepsWhenPluggedIn && (
                  <p className="m-0 border-t border-border px-4 py-3">
                    This laptop goes to sleep by itself when plugged in, and the TV loses KaijuFlow while it sleeps. To
                    turn it off: Settings → Power → Automatic Suspend, and turn off "When Plugged In".
                  </p>
                )}
                {finishing && finishing !== 'busy' && (
                  <p role="alert" className="m-0 px-4 pb-3 text-danger">
                    {finishing}
                  </p>
                )}
              </Block>
            </>
          )
        }
        rail={<SetupRail current={3} state={state} />}
      />
    </div>
  );
}
