// The Playback page (spec #323, #333): one Head start switch, worded by what it costs, saving at once. The rail shows the
// Play entry as a player lists it. Auto play has no control here (on hold).
import { useEffect, useState } from 'react';
import { Block, MainAndRail, PageHead } from '@/components/layout';
import { SavingSwitch } from '@/components/SavingSwitch';
import { loadPlayback, saveHeadStart, type Playback } from './api';

type Load = { state: 'loading' } | { state: 'signed-out' } | { state: 'failed'; why: string } | { state: 'ready'; playback: Playback };

const link = 'font-medium text-accent-text underline decoration-1 underline-offset-[3px] hover:decoration-2';

function HeadStart({ load, setPlayback }: { load: Load; setPlayback: (p: Playback) => void }) {
  if (load.state === 'loading') return <p className="m-0 px-4 py-3 text-text-muted">Loading…</p>;
  if (load.state === 'signed-out') {
    return (
      <p className="m-0 px-4 py-3">
        Sign in to change this. {/* A full page load: the sign-in is in the old settings app for now. */}
        <a href="/old/" className={link}>Sign in</a>
      </p>
    );
  }
  if (load.state === 'failed') return <p className="m-0 px-4 py-3 text-danger">Couldn't load the setting: {load.why}</p>;
  const { playback } = load;
  return (
    <div data-search-target="head-start" className="flex flex-col gap-2 px-4 py-3">
      <SavingSwitch
        label="Head start"
        cost={`Start checking when a title is opened: about ${playback.downloads} indexer downloads each time`}
        checked={playback.headStart}
        save={async (on) => setPlayback(await saveHeadStart(on))}
      />
      <p className="m-0 text-[13px] text-text-muted">
        {playback.headStart
          ? 'A title is often ready by the time you press Play.'
          : 'Checking starts when you press Play, so the first play of a title takes longer. It still plays.'}
      </p>
    </div>
  );
}

function PlayEntry() {
  return (
    <Block title="In your player" note="First in every title's list">
      <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 px-4 py-3">
        <span className="font-semibold">KaijuFlow ▶ Play</span>
        <span className="text-text-muted">Plays the first release that is checked and ready</span>
      </div>
    </Block>
  );
}

export function PlaybackPage() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  useEffect(() => {
    loadPlayback().then(
      (p) => setLoad(p ? { state: 'ready', playback: p } : { state: 'signed-out' }),
      (e: Error) => setLoad({ state: 'failed', why: e.message }),
    );
  }, []);
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Playback" sub="How KaijuFlow starts a play." />
      <MainAndRail
        main={
          <Block title="Head start" note="Saves at once">
            <HeadStart load={load} setPlayback={(playback) => setLoad({ state: 'ready', playback })} />
          </Block>
        }
        rail={<PlayEntry />}
      />
    </div>
  );
}
