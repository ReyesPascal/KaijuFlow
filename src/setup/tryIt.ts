/**
 * Setup's Try it (spec #323 story 16, #328): KaijuFlow searches a well-known title by itself, as a player's list would,
 * and runs the Play-time check on the top Source, so the stranger sees it work before installing. The answer is in
 * words. Nothing is played, prepared or handed to AltMount.
 */

import type { HealthCheckResult } from '../health/types.js';
import { checkSource, isHealthy, type SourceToCheck } from '../play/playTimeCheck.js';
import { findSources } from '../addon/index.js';

/** The title Try it searches: well known and on every general indexer. */
export const TRY_TITLE = { type: 'movie' as const, imdbId: 'tt0133093', name: 'The Matrix', year: '1999' };

export interface TryResult {
  /** The title searched, as shown: "The Matrix (1999)". */
  title: string;
  found: number;
  top?: { title: string; indexer?: string; healthy: boolean; message: string };
  /** True when the top Source checked healthy: KaijuFlow can play. */
  ok: boolean;
  message: string;
}

export interface TryDeps {
  find: (type: 'movie', imdbId: string) => Promise<{ title?: string; year?: string; sources: (SourceToCheck & { title?: string })[] }>;
  check: (source: SourceToCheck) => Promise<HealthCheckResult>;
  isHealthy: (result: HealthCheckResult) => boolean;
}

const sources = (n: number) => `${n} Source${n === 1 ? '' : 's'}`; // GLOSSARY: one indexer's NZB is a Source

export async function tryIt(deps: TryDeps): Promise<TryResult> {
  let found: Awaited<ReturnType<TryDeps['find']>>;
  const fallbackTitle = `${TRY_TITLE.name} (${TRY_TITLE.year})`;
  try {
    found = await deps.find(TRY_TITLE.type, TRY_TITLE.imdbId);
  } catch (e) {
    return { title: fallbackTitle, found: 0, ok: false, message: `The search failed: ${(e as Error).message}. Check your indexer, then try again.` };
  }
  const title = found.title ? `${found.title}${found.year ? ` (${found.year})` : ''}` : fallbackTitle;
  const n = found.sources.length;
  if (n === 0) {
    return { title, found: 0, ok: false, message: `Your indexers found no Sources of ${title}. Check your indexer on Connect, then try again.` };
  }
  const source = found.sources[0];
  let result: HealthCheckResult;
  try {
    result = await deps.check(source);
  } catch (e) {
    result = { status: 'error', message: (e as Error).message, playable: false };
  }
  const healthy = deps.isHealthy(result);
  const top = { title: source.title ?? 'The top Source', indexer: source.indexerName, healthy, message: result.message };
  return {
    title, found: n, top, ok: healthy,
    message: healthy
      ? `Found ${sources(n)}. The top one checked healthy, so KaijuFlow can play it.`
      : `Found ${sources(n)}, but the top one did not pass its check: ${result.message}. When you press Play, KaijuFlow skips a Source that fails and plays the next.`,
  };
}

/** Try it as setup's route runs it (server.ts): the real search and Health check. */
export const runTryIt = (): Promise<TryResult> => tryIt({ find: findSources, check: checkSource, isHealthy });
