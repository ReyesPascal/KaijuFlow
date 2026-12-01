// The Playback page's calls to KaijuFlow's settings API, with the sign-in the old app keeps (`auth_token`, same origin).
// The Head start is `ultimateFallback.whenToResolve`: 'on-results' starts checking when a title's list is asked for,
// 'on-tile-selection' only on a press of the Play entry.

const DIDNT_ANSWER = "KaijuFlow didn't answer. Check it is running, then try again.";

function token(): string | null {
  try { return localStorage.getItem('auth_token'); } catch { return null; }
}

async function call(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
  const t = token();
  try {
    return await fetch(path, {
      method: init.method ?? 'GET',
      headers: { ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(t ? { Authorization: `Bearer ${t}` } : {}) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new Error(DIDNT_ANSWER);
  }
}

export interface Playback {
  headStart: boolean;
  /** The NZBs a Head start grabs for a title: the Sources checked at once. */
  downloads: number;
}

const fromConfig = (c: { ultimateFallback?: { whenToResolve?: string }; headStartDownloads?: number }): Playback => ({
  headStart: c.ultimateFallback?.whenToResolve !== 'on-tile-selection',
  downloads: c.headStartDownloads ?? 3,
});

/** The saved settings; null when this browser isn't signed in. */
export async function loadPlayback(): Promise<Playback | null> {
  const r = await call('/api/config');
  if (r.status === 401) return null;
  if (!r.ok) throw new Error(`KaijuFlow answered ${r.status}.`);
  return fromConfig(await r.json());
}

/** Save the Head start; resolves with what KaijuFlow now holds. */
export async function saveHeadStart(on: boolean): Promise<Playback> {
  const r = await call('/api/settings', { method: 'PUT', body: { ultimateFallback: { whenToResolve: on ? 'on-results' : 'on-tile-selection' } } });
  const body = await r.json().catch(() => ({}));
  if (r.status === 401) throw new Error('you are signed out. Sign in again, then switch it.');
  if (!r.ok) throw new Error(body.error ?? `KaijuFlow answered ${r.status}.`);
  return fromConfig(body);
}
