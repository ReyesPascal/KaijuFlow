/**
 * Upstream's names, renamed (#340, spec #323). The one place KaijuFlow's code still says them: an old config or env
 * that carries them loads under the new names.
 *  - The config key of how KaijuFlow plays (the Play entry, the Head start, walking on) was upstream's group name;
 *    it is `play` now. The old app's card order named it too.
 *  - Its env names were upstream's too; they are `PLAY_*` now. An old name is still read, and the log says the new one.
 *  - The Play entry's sessions file was named after it.
 */
import fs from 'fs';
import path from 'path';

export const OLD_PLAY_KEY = 'ultimateFallback';

/** Each env name upstream used that KaijuFlow still reads, under its new name. */
export const RENAMED_ENV: Readonly<Record<string, string>> = {
  ULTIMATE_FALLBACK_CANDIDATE_COUNT: 'PLAY_CANDIDATE_COUNT',
  ULTIMATE_FALLBACK_WHEN_TO_RESOLVE: 'PLAY_WHEN_TO_RESOLVE',
  ULTIMATE_FALLBACK_PRIORITY_MOVIES_TIMEOUT: 'PLAY_MOVIES_TIMEOUT',
  ULTIMATE_FALLBACK_PRIORITY_TV_TIMEOUT: 'PLAY_TV_TIMEOUT',
  ULTIMATE_FALLBACK_PRIORITY_SEASON_PACK_TIMEOUT: 'PLAY_SEASON_PACK_TIMEOUT',
};

/** Move an old config's group to `play` (a `play` already there wins, key by key). True when it changed `c`. */
export function renameOldPlayKey(c: Record<string, unknown>): boolean {
  let changed = false;
  if (OLD_PLAY_KEY in c) {
    const old = c[OLD_PLAY_KEY];
    const now = c.play;
    if (old && typeof old === 'object') {
      c.play = { ...(old as Record<string, unknown>), ...(now && typeof now === 'object' ? now as Record<string, unknown> : {}) };
    }
    delete c[OLD_PLAY_KEY];
    changed = true;
  }
  if (Array.isArray(c.cardOrder) && c.cardOrder.includes(OLD_PLAY_KEY)) {
    c.cardOrder = c.cardOrder.filter(k => k !== OLD_PLAY_KEY);
    changed = true;
  }
  return changed;
}

/** Read each old env name under its new one (unless the new one is set), and return a line per old name set. */
export function readRenamedEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  const lines: string[] = [];
  for (const [old, now] of Object.entries(RENAMED_ENV)) {
    if (env[old] === undefined || env[old] === '') continue;
    if (env[now] === undefined || env[now] === '') {
      env[now] = env[old];
      lines.push(`⚠️  ${old} is an old name: rename it ${now}. Read as ${now}=${env[old]} for now.`);
    } else {
      lines.push(`⚠️  ${old} is an old name: rename it ${now}. Ignored, since ${now} is set.`);
    }
  }
  return lines;
}

/** The Play entry's sessions file under its old name moves to its new name, once. */
export function renameOldSessionsFile(configDir: string, newName: string): boolean {
  const old = path.join(configDir, 'uf-sessions.json'), now = path.join(configDir, newName);
  if (!fs.existsSync(old) || fs.existsSync(now)) return false;
  try { fs.renameSync(old, now); return true; } catch { return false; }
}
