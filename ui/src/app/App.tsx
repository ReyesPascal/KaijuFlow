// Every page has its own address (React Router, declarative mode), so reload, Back and links work.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Shell } from '@/shell/Shell';
import { pages, setupSteps } from '@/pages';
import { NotFoundPage, SetupStepStub, StubPage } from '@/pages/Stub';
import { AuthProvider } from '@/auth/auth';
import { Home } from '@/setup/Home';
import { CreateLoginStep } from '@/setup/CreateLogin';
import { ConnectStep } from '@/setup/Connect';
import type { PageId } from '@/pages';
import { AccountPage } from '@/pages/Account';

/** The pages built so far; the rest are stubs until their tickets. Each page's ticket adds its line. */
const builtPages: Partial<Record<PageId, () => React.JSX.Element>> = {
  account: AccountPage,
};

/** The setup steps built so far; the rest are stubs until their tickets. */
const builtSteps: Record<string, () => React.JSX.Element> = {
  '/setup/login': CreateLoginStep,
  '/setup/connect': ConnectStep,
};

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell>
          <Routes>
            <Route path="/" element={<Home />} />
            {pages.map((p) => {
              const Page = builtPages[p.id];
              return <Route key={p.path} path={p.path} element={Page ? <Page /> : <StubPage page={p} />} />;
            })}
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
