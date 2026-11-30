/**
 * An indexer's caps fetched by KaijuFlow itself (#297): a Newznab indexer with no caps saved, or caps saved as unknown,
 * is asked `t=caps` once and its caps are kept in the config, so Kaiju Search asks it by every ID they list
 * (`idWaysOf`). A search never waits on the fetch: it asks the indexer by IMDb until the caps are kept. A failed fetch
 * keeps nothing (the indexer stays asked by IMDb) and is tried again only after CAPS_RETRY_MS. Fetches of the same
 * indexer share one request.
 */
import type { IndexerCaps, UsenetIndexer } from '../types.js';
import { asRead } from '../config/capsMigration.js';
import { configData, updateIndexer } from '../config/index.js';
import { fetchIndexerCaps } from '../parsers/newznabClient.js';

/** How long after a fetch an indexer whose caps are still unknown is not asked for them again. */
export const CAPS_RETRY_MS = 60 * 60 * 1000;

export interface CapsKeeperDeps {
  fetchCaps: (indexer: UsenetIndexer) => Promise<IndexerCaps>;
  /** Keeps an indexer's fetched caps (the default saves them in the config file). */
  keep: (name: string, caps: IndexerCaps) => void;
  now: () => number;
}

/** True when the caps say nothing about either kind of search: never fetched, or saved as unknown. */
export function capsUnknown(caps: IndexerCaps | undefined): boolean {
  const read = asRead(caps);
  return read?.movieSearchParams === undefined && read?.tvSearchParams === undefined;
}

/** The default keep: the caps go to the indexer as it is now, unless its address or key changed while they were fetched. */
function keepInConfig(asked: UsenetIndexer) {
  return (name: string, caps: IndexerCaps) => {
    const now = configData.indexers.find(i => i.name === name);
    if (!now || now.url !== asked.url || now.apiKey !== asked.apiKey) return;
    try {
      updateIndexer(name, { caps });
    } catch (error) {
      console.error(`⚠️  Caps of ${name} could not be saved (kept until restart): ${(error as Error).message}`);
    }
  };
}

const defaults: CapsKeeperDeps = {
  fetchCaps: i => fetchIndexerCaps(i.url, i.apiKey, i.name, i.zyclops),
  keep: () => { throw new Error('replaced per indexer'); },
  now: () => Date.now(),
};

function createCapsKeeper(deps: Partial<CapsKeeperDeps>) {
  const d = { ...defaults, ...deps };
  const keep = (i: UsenetIndexer) => deps.keep ?? keepInConfig(i);
  const tried = new Map<string, number>(); // indexer (name, address, key) -> when its last fetch ended
  const inFlight = new Map<string, Promise<void>>();

  const fetchOne = (i: UsenetIndexer, key: string) => {
    const running = (async () => {
      try {
        const caps = await d.fetchCaps(i);
        keep(i)(i.name, caps);
        console.log(`🔍 Caps of ${i.name} fetched and kept`);
      } catch (error) {
        console.warn(`⚠️  Caps of ${i.name} could not be fetched, asked by IMDb for now: ${(error as Error).message}`);
      } finally {
        tried.set(key, d.now());
        inFlight.delete(key);
      }
    })();
    inFlight.set(key, running);
    return running;
  };

  return (indexers: UsenetIndexer[]): Promise<void> => Promise.all(indexers.map(i => {
    const key = `${i.name}\n${i.url}\n${i.apiKey}`;
    const running = inFlight.get(key);
    if (running) return running;
    if (!capsUnknown(i.caps)) return undefined;
    const at = tried.get(key);
    if (at !== undefined && d.now() - at < CAPS_RETRY_MS) return undefined;
    return fetchOne(i, key);
  })).then(() => undefined);
}

let keeper = createCapsKeeper({});

/** Fetches and keeps the caps of each of these indexers whose caps are unknown; resolves when all are done. */
export function keepIndexerCaps(indexers: UsenetIndexer[]): Promise<void> {
  return keeper(indexers);
}

/** For tests: a new keeper (nothing tried yet) with these deps in place of the defaults. */
export function setCapsKeeper(deps: Partial<CapsKeeperDeps>): void {
  keeper = createCapsKeeper(deps);
}
