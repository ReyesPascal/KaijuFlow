// Every page has its own address (React Router, declarative mode), so reload, Back and links work.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Shell } from '@/shell/Shell';
import { pages, setupSteps } from '@/pages';
import { NotFoundPage, SetupStepStub, StubPage } from '@/pages/Stub';
import type { PageId } from '@/pages';
import { PlaybackPage } from '@/pages/playback/PlaybackPage';

// The pages built so far; the rest show their stub. Each page's ticket adds its line.
const built: Partial<Record<PageId, () => React.JSX.Element>> = {
  playback: PlaybackPage,
};

export function App() {
  return (
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<Navigate to="/status" replace />} />
          {pages.map((p) => {
            const Built = built[p.id];
            return <Route key={p.path} path={p.path} element={Built ? <Built /> : <StubPage page={p} />} />;
          })}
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
