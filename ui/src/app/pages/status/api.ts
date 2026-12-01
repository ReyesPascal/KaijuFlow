// The Status page's server calls (src/routes/status.ts). The new app has no sign-in screen yet (#326, #338): the token is
// the one the old app's sign-in keeps in this browser, so a viewer signed in there is signed in here.

export type Tone = 'ok' | 'warn' | 'danger' | 'off';

export interface Verdict {
  level: 'ok' | 'warn' | 'danger';
  text: string;
  reason?: string;
  action?: { label: string; to: string } | { label: string; check: true };
}

export interface Connection {
  tone: Tone;
  state: string;
  detail?: string;
}

export interface PlayRecord {
  at: string;
  title: string;
  result: 'played' | 'failed';
  seconds?: number;
  release?: string;
  indexer?: string;
  failedSources: number;
  reason?: string;
}

export interface StatusData {
  verdict: Verdict;
  connections: {
    checkedAt: string;
    altmount: Connection;
    provider: Connection;
    indexers: Connection & { list: { name: string; tone: 'ok' | 'danger'; message: string }[]; off: number };
    lookups: Connection & { tmdb: Tone; tvdb: Tone };
  };
  plays: PlayRecord[];
  today: { plays: number; failed: number; medianSeconds: number | null };
  version: string;
}

/** Why a call failed, in words; `signedOut` when the server wants a sign-in. */
export class CallError extends Error {
  constructor(message: string, readonly signedOut = false) {
    super(message);
  }
}

function token(): string | null {
  try {
    return localStorage.getItem('auth_token');
  } catch {
    return null;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const t = token();
  if (!t) throw new CallError('Not signed in', true);
  let r: Response;
  try {
    r = await fetch(path, { ...init, headers: { Authorization: `Bearer ${t}`, ...init?.headers } });
  } catch {
    throw new CallError('KaijuFlow did not answer. Check it is running, then try again.');
  }
  if (r.status === 401) throw new CallError('Your sign-in has ended', true);
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new CallError(body?.error ? `KaijuFlow said: ${body.error}` : `KaijuFlow answered ${r.status}`);
  return body as T;
}

export const getStatus = (fresh = false) => call<StatusData>(`/api/status${fresh ? '?fresh=1' : ''}`);

export const clearCache = () => call<{ message: string }>('/api/status/clear-cache', { method: 'POST' });
