// PROTOTYPE, throwaway: 5 directions for KaijuFlow's new settings UI on one page.
// URL: ?d=A..E &s=status|indexers|connect|play &state=normal|empty|error|loading &theme=light|dark
// Each direction lives in src/directions/<X>/ and owns its tokens, font and layout; only data and the switcher are shared.
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { Switcher } from './shared/Switcher';
import type { DirectionModule, Screen, Theme, ViewState } from './shared/types';
import A from './directions/A';
import B from './directions/B';
import C from './directions/C';
import D from './directions/D';
import E from './directions/E';
import F from './directions/M';
import G from './directions/G';
import H from './directions/H';
import I from './directions/I';
import J from './directions/J';
import K from './directions/K';

const directions: Record<string, DirectionModule> = { K, F, G, H, I, J, A, B, C, D, E };
const keys = Object.keys(directions);

function read() {
  const q = new URLSearchParams(location.search);
  const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
  return {
    d: keys.includes(q.get('d') ?? '') ? q.get('d')! : 'K',
    screen: (q.get('s') ?? 'status') as Screen,
    state: (q.get('state') ?? 'normal') as ViewState,
    theme: (q.get('theme') ?? (sysDark ? 'dark' : 'light')) as Theme,
  };
}

function App() {
  const [v, setV] = useState(read);
  useEffect(() => {
    const on = () => setV(read());
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = v.theme; }, [v.theme]);

  const set = (k: 'd' | 's' | 'state' | 'theme', val: string) => {
    const q = new URLSearchParams(location.search);
    q.set(k, val);
    history.replaceState(null, '', `?${q}`);
    setV(read());
  };
  const mod = directions[v.d];
  const names = Object.fromEntries(keys.map((k) => [k, directions[k].name]));

  return (
    <>
      <div data-direction={v.d} key={v.d}>
        <mod.Direction screen={v.screen} state={v.state} theme={v.theme} go={(s) => set('s', s)} />
      </div>
      <Switcher keys={keys} names={names} d={v.d} screen={v.screen} state={v.state} theme={v.theme} set={set} />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
