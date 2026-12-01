// Every page has its own address (React Router, declarative mode), so reload, Back and links work.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Shell } from '@/shell/Shell';
import { pages, setupSteps } from '@/pages';
import { NotFoundPage, SetupStepStub, StubPage } from '@/pages/Stub';
import { StatusPage } from '@/pages/status/StatusPage';

export function App() {
  return (
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<Navigate to="/status" replace />} />
          <Route path="/status" element={<StatusPage />} />
          {pages.filter((p) => p.id !== 'status').map((p) => (
            <Route key={p.path} path={p.path} element={<StubPage page={p} />} />
          ))}
          <Route path="/setup" element={<Navigate to={setupSteps[0].path} replace />} />
          {setupSteps.map((s) => (
            <Route key={s.path} path={s.path} element={<SetupStepStub step={s} />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  );
}
