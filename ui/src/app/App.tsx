// Every page has its own address (React Router, declarative mode), so reload, Back and links work.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Shell } from '@/shell/Shell';
import type { ReactNode } from 'react';
import { pages, setupSteps, type Page, type PageId } from '@/pages';
import { NotFoundPage, SetupStepStub, StubPage } from '@/pages/Stub';
import { ResultsPage } from '@/pages/results/ResultsPage';
import { StatusPage } from '@/pages/status/StatusPage';
import { AuthProvider } from '@/auth/auth';
import { Home } from '@/setup/Home';
import { CreateLoginStep } from '@/setup/CreateLogin';
import { ConnectStep } from '@/setup/Connect';
import { UsenetPage } from '@/usenet/UsenetPage';
import { PlaybackPage } from '@/pages/playback/PlaybackPage';
import { InstallPage } from '@/pages/install/InstallPage';
import { TryItStep } from '@/setup/TryIt';
import { AccountPage } from '@/pages/Account';
import { IndexersPage } from '@/pages/indexers/IndexersPage';

/** The pages built so far; the others are stubs saying what will be there. */
const built: Partial<Record<PageId, (p: Page) => ReactNode>> = {
  status: () => <StatusPage />,
  results: (p) => <ResultsPage page={p} />,
  usenet: () => <UsenetPage />,
  playback: () => <PlaybackPage />,
  install: () => <InstallPage />,
  account: () => <AccountPage />,
  indexers: () => <IndexersPage />,
};

/** The setup steps built so far; the rest are stubs until their tickets. */
const builtSteps: Record<string, () => React.JSX.Element> = {
  '/setup/login': CreateLoginStep,
  '/setup/connect': ConnectStep,
  '/setup/try': TryItStep,
};

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell>
          <Routes>
            <Route path="/" element={<Home />} />
            {pages.map((p) => (
              <Route key={p.path} path={p.path} element={built[p.id]?.(p) ?? <StubPage page={p} />} />
            ))}
            <Route path="/setup" element={<Navigate to={setupSteps[0].path} replace />} />
            {setupSteps.map((s) => {
              const Step = builtSteps[s.path];
              return <Route key={s.path} path={s.path} element={Step ? <Step /> : <SetupStepStub step={s} />} />;
            })}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Shell>
      </AuthProvider>
    </BrowserRouter>
  );
}
