// PROTOTYPE, throwaway. Floating bar: direction (← →), screen, state, theme, and the rating card (F).
// Deliberately styled apart from every direction (black pill, system font) so it is not judged as design.
import { useEffect, useState } from 'react';
import type { Screen, Theme, ViewState } from './types';

const SCREENS: Screen[] = ['status', 'indexers', 'connect', 'play'];
const STATES: ViewState[] = ['normal', 'empty', 'error', 'loading'];
const TRAITS = ['Type', 'Colour', 'Density', 'Navigation', 'Layout', 'Controls'] as const;
type Vote = 'up' | 'down' | '';

const bar: React.CSSProperties = {
  position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 9999,
  display: 'flex', gap: 8, alignItems: 'center', padding: '6px 10px', borderRadius: 999,
  background: '#111', color: '#fff', font: '13px/1.2 system-ui, sans-serif', boxShadow: '0 4px 20px rgba(0,0,0,.35)',
};
const btn: React.CSSProperties = { background: '#333', color: '#fff', border: 0, borderRadius: 999, padding: '4px 10px', cursor: 'pointer', font: 'inherit' };
const sel: React.CSSProperties = { ...btn, padding: '4px 6px' };

function typing(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

export function Switcher(p: {
  keys: string[]; names: Record<string, string>; d: string; screen: Screen; state: ViewState; theme: Theme;
  set: (k: 'd' | 's' | 'state' | 'theme', v: string) => void;
}) {
  const [card, setCard] = useState(false);
  const i = p.keys.indexOf(p.d);
  const step = (n: number) => p.set('d', p.keys[(i + n + p.keys.length) % p.keys.length]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'f' || e.key === 'F') setCard((c) => !c);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  return (
    <>
      {card && <RatingCard d={p.d} name={p.names[p.d]} close={() => setCard(false)} />}
      <div style={bar} role="toolbar" aria-label="Prototype switcher (not part of the design)">
        <button style={btn} onClick={() => step(-1)} aria-label="Previous direction">←</button>
        <strong style={{ minWidth: 150, textAlign: 'center' }}>{p.d} · {p.names[p.d]}</strong>
        <button style={btn} onClick={() => step(1)} aria-label="Next direction">→</button>
        <select style={sel} value={p.screen} onChange={(e) => p.set('s', e.target.value)} aria-label="Screen">
          {SCREENS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select style={sel} value={p.state} onChange={(e) => p.set('state', e.target.value)} aria-label="State">
          {STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <button style={btn} onClick={() => p.set('theme', p.theme === 'dark' ? 'light' : 'dark')}>{p.theme === 'dark' ? '☾ dark' : '☀ light'}</button>
        <button style={{ ...btn, background: '#2563eb' }} onClick={() => setCard((c) => !c)}>Rate (F)</button>
      </div>
    </>
  );
}

function RatingCard({ d, name, close }: { d: string; name: string; close: () => void }) {
  const [votes, setVotes] = useState<Record<string, Vote>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [overall, setOverall] = useState('');
  const [saved, setSaved] = useState('');

  useEffect(() => {
    fetch('/__feedback').then((r) => r.json()).then((all) => {
      const c = all[d];
      if (c) { setVotes(c.votes ?? {}); setNotes(c.notes ?? {}); setOverall(c.overall ?? ''); }
    }).catch(() => {});
  }, [d]);

  const save = async () => {
    await fetch('/__feedback', { method: 'POST', body: JSON.stringify({ direction: d, card: { name, votes, notes, overall } }) });
    setSaved('Saved');
  };

  const box: React.CSSProperties = {
    position: 'fixed', right: 16, bottom: 72, zIndex: 9999, width: 360, padding: 14, borderRadius: 12,
    background: '#111', color: '#fff', font: '13px/1.35 system-ui, sans-serif', boxShadow: '0 8px 30px rgba(0,0,0,.4)',
  };
  const input: React.CSSProperties = { width: '100%', background: '#222', color: '#fff', border: '1px solid #444', borderRadius: 6, padding: '4px 6px', font: 'inherit' };
  return (
    <div style={box} role="dialog" aria-label={`Rate direction ${d}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <strong>Rate {d} · {name}</strong>
        <button style={btn} onClick={close} aria-label="Close">✕</button>
      </div>
      {TRAITS.map((t) => (
        <div key={t} style={{ display: 'grid', gridTemplateColumns: '78px 64px 1fr', gap: 6, alignItems: 'center', marginBottom: 6 }}>
          <span>{t}</span>
          <span>
            {(['up', 'down'] as Vote[]).map((v) => (
              <button key={v} style={{ ...btn, padding: '2px 6px', marginRight: 2, background: votes[t] === v ? (v === 'up' ? '#15803d' : '#b91c1c') : '#333' }}
                onClick={() => setVotes({ ...votes, [t]: votes[t] === v ? '' : v })} aria-pressed={votes[t] === v}
                aria-label={`${t} ${v === 'up' ? 'like' : 'dislike'}`}>{v === 'up' ? '👍' : '👎'}</button>
            ))}
          </span>
          <input style={input} placeholder="note" value={notes[t] ?? ''} onChange={(e) => setNotes({ ...notes, [t]: e.target.value })} aria-label={`${t} note`} />
        </div>
      ))}
      <textarea style={{ ...input, height: 56, marginTop: 4 }} placeholder="Anything else about this direction" value={overall} onChange={(e) => setOverall(e.target.value)} aria-label="Overall note" />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
        <button style={{ ...btn, background: '#2563eb' }} onClick={save}>Save rating</button>
        <span role="status">{saved}</span>
      </div>
    </div>
  );
}
