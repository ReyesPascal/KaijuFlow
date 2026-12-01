// Setup step 2, Connect (#326): the Usenet provider, entered once and tested on Save. The TMDB key, the first indexer
// and the optional TVDB key join this step in #327. The rail says what this step still needs, from the server.
import { useState } from 'react';
import { Navigate } from 'react-router';
import type { ReactNode } from 'react';
import { useId } from 'react';
import { MainAndRail, PageHead, box } from '@/components/layout';
import { StateLine } from '@/components/form';
import { useAuth } from '@/auth/auth';
import { SignInForm } from '@/auth/SignIn';
import { ProviderForm } from '@/usenet/ProviderForm';
import { cn } from '@/lib/utils';
import { SetupRail } from './SetupRail';
import { useSetupState, type SetupPart } from './useSetupState';

/** One part of Connect: a numbered head with its state at the right, then its box. */
function Part({ n, title, lead, end, children }: { n: number; title: string; lead: string; end: ReactNode; children: ReactNode }) {
  const hid = useId();
  return (
    <section aria-labelledby={hid} className="min-w-0">
      <div className="mb-2 flex min-h-7 flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <h2 id={hid} className="m-0 text-[17px] leading-6 font-bold">
          {n}. {title}
        </h2>
        <span className="min-w-0 text-[13px] text-text-muted">{lead}</span>
        <span className="ml-auto self-center text-[13px]">{end}</span>
      </div>
      <div className={cn(box, 'flex flex-col gap-4 p-4')}>{children}</div>
    </section>
  );
}

function PartState({ passed, failed, optional }: { passed: boolean | undefined; failed?: boolean; optional?: boolean }) {
  if (passed) return <StateLine tone="ok">Passed</StateLine>;
  if (failed) return <StateLine tone="danger">Test failed</StateLine>;
  return <span className="text-text-muted">{optional ? 'Optional' : 'Needed'}</span>;
}

/** A part #327 builds: said plainly, with where to enter it until then. */
function Later({ what, passed }: { what: string; passed?: boolean }) {
  if (passed) {
    return (
      <p className="m-0">
        Added. This part of setup is being built; until it is, change it in{' '}
        <a href="/old/" className="font-medium text-accent-text underline decoration-1 underline-offset-[3px] hover:decoration-2">
          the old settings
        </a>
        .
      </p>
    );
  }
  return (
    <p className="m-0">
      This part of setup is being built. Until it is, add {what} in{' '}
      <a href="/old/" className="font-medium text-accent-text underline decoration-1 underline-offset-[3px] hover:decoration-2">
        the old settings
      </a>
      ; this step sees it when you come back.
    </p>
  );
}

export function ConnectStep() {
  const { status } = useAuth();
  const { state, error, refresh } = useSetupState();
  const [failed, setFailed] = useState<Partial<Record<SetupPart, boolean>>>({});
  if (status === 'setup_required') return <Navigate to="/setup/login" replace />;
  const heard = (part: SetupPart) => (passed: boolean) => {
    setFailed((f) => ({ ...f, [part]: !passed }));
    refresh();
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Connect" sub="Setup, step 2 of 3. Each part is tested when you save; what passed stays saved." />
      <MainAndRail
        main={
          status === 'login_required' ? (
            <section aria-label="Sign in" className={cn(box, 'overflow-hidden')}>
              <p className="m-0 px-4 pt-4">Sign in with this KaijuFlow's login to go on with setup.</p>
              <SignInForm />
            </section>
          ) : status === 'unreachable' ? (
            <StateLine tone="danger">KaijuFlow didn't answer. Check it is running, then reload this page.</StateLine>
          ) : status === 'loading' ? null : (
            <>
              {error && <StateLine tone="danger">{error}</StateLine>}
              <Part
                n={1}
                title="Usenet provider"
                lead="From your provider's welcome email"
                end={<PartState passed={state?.passed.provider} failed={failed.provider} />}
              >
                <ProviderForm onResult={heard('provider')} />
              </Part>
              <Part n={2} title="TMDB key" lead="Free, about two minutes" end={<PartState passed={state?.passed.tmdb} />}>
                <Later what="the TMDB key (Search settings)" passed={state?.passed.tmdb} />
              </Part>
              <Part n={3} title="First indexer" lead="Pick yours, paste its key" end={<PartState passed={state?.passed.indexer} />}>
                <Later what="your indexer (Indexers)" passed={state?.passed.indexer} />
              </Part>
              <Part n={4} title="TVDB key" lead="Finds more TV releases" end={<PartState passed={state?.passed.tvdb} optional />}>
                <Later what="the TVDB key (Search settings)" passed={state?.passed.tvdb} />
              </Part>
            </>
          )
        }
        rail={<SetupRail current={2} state={state} failed={failed} />}
      />
    </div>
  );
}
