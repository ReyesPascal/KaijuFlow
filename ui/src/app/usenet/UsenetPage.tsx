// The Usenet page (#331): the viewer's Usenet provider, changed and tested with one Save and test and written to
// KaijuFlow and the built-in AltMount together, with "Verify TLS certificates" under Advanced. The rail says AltMount's
// state in one line ("Connected, built in"): KaijuFlow runs it and sets it up, so there is nothing to manage there.
import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { Block, MainAndRail, PageHead, box } from '@/components/layout';
import { Button, StateLine } from '@/components/form';
import { useAuth } from '@/auth/auth';
import { SignInForm } from '@/auth/SignIn';
import { cn } from '@/lib/utils';
import { ProviderForm, SEARCH_TARGET } from './ProviderForm';
import { loadAltmount, type AltmountState } from './provider';

function AltmountLine() {
  const [s, setS] = useState<AltmountState | null>(null);
  const check = useCallback(() => {
    setS(null);
    void loadAltmount().then(setS);
  }, []);
  useEffect(check, [check]);
  return (
    <Block title="AltMount" note="Runs beside KaijuFlow">
      <div className="flex flex-col gap-1.5 px-4 py-3" role="status" aria-live="polite">
        {!s ? (
          <StateLine tone="checking">Checking AltMount…</StateLine>
        ) : (
          <>
            <StateLine tone={s.ok ? 'ok' : 'danger'}>{s.state}</StateLine>
            <p className="m-0 text-[13px] text-text-muted">
              {s.ok
                ? 'KaijuFlow sets it up and gives it your provider; there is nothing to manage.'
                : (s.detail ?? 'KaijuFlow could not reach it.')}
            </p>
            {!s.ok && (
              <Button kind="quiet" className="self-start" onClick={check}>
                Check again
              </Button>
            )}
          </>
        )}
      </div>
    </Block>
  );
}

export function UsenetPage() {
  const { status } = useAuth();
  if (status === 'setup_required') return <Navigate to="/setup/login" replace />;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Usenet" sub="Your Usenet provider and the built-in AltMount." />
      {status === 'login_required' ? (
        <MainAndRail
          main={
            <section aria-label="Sign in" className={cn(box, 'overflow-hidden')}>
              <p className="m-0 px-4 pt-4">Sign in with this KaijuFlow's login to see your Usenet provider.</p>
              <SignInForm />
            </section>
          }
        />
      ) : status === 'unreachable' ? (
        <StateLine tone="danger">KaijuFlow didn't answer. Check it is running, then reload this page.</StateLine>
      ) : status === 'loading' ? null : (
        <MainAndRail
          main={
            <Block title="Usenet provider" note="Tested when you save; AltMount gets it too">
              <div className="flex flex-col p-4" data-search-target={SEARCH_TARGET.provider}>
                <ProviderForm advanced />
              </div>
            </Block>
          }
          rail={<AltmountLine />}
        />
      )}
    </div>
  );
}
