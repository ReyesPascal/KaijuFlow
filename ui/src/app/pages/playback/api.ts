// The Playback page's calls to KaijuFlow's settings API (#333). The Head start is `ultimateFallback.whenToResolve`:
// 'on-results' starts checking when a title's list is asked for, 'on-tile-selection' only on a press of the Play entry.
import { api } from '@/lib/api';

export interface Playback {
  headStart: boolean;
  /** The NZBs a Head start grabs for a title: the Sources checked at once. */
  downloads: number;
}

type ConfigBody = { ultimateFallback?: { whenToResolve?: string }; headStartDownloads?: number; error?: string; message?: string };

const fromConfig = (c: ConfigBody): Playback => ({
  headStart: c.ultimateFallback?.whenToResolve !== 'on-tile-selection',
  downloads: c.headStartDownloads ?? 3,
});

const why = (status: number, body: ConfigBody) =>
  status === 401 ? 'you are signed out. Sign in again, then switch it.' : (body.message ?? body.error ?? `KaijuFlow answered ${status}.`);

/** The saved settings. */
export async function loadPlayback(): Promise<Playback> {
  const r = await api<ConfigBody>('/api/config');
  if (r.status !== 200) throw new Error(why(r.status, r.body));
  return fromConfig(r.body);
}

/** Save the Head start; resolves with what KaijuFlow now holds. */
export async function saveHeadStart(on: boolean): Promise<Playback> {
  const r = await api<ConfigBody>('/api/settings', { method: 'PUT', body: { ultimateFallback: { whenToResolve: on ? 'on-results' : 'on-tile-selection' } } });
  if (r.status !== 200) throw new Error(why(r.status, r.body));
  return fromConfig(r.body);
}
