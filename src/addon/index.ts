/**
 * Stremio Addon — Main Entry Point
 *
 * Connects to Stremio and handles stream requests.
 *
 * What this does:
 *      manifest - Tells Stremio our addon capabilities
 *      defineStreamHandler - Called when user clicks "Watch"
 *      Parses IMDB ID and season/episode from request
 *      Searches all indexers in parallel with Promise.all()
 *      Sorts results by quality (best first)
 *      Returns NZB links as externalUrl (user's download client handles them)
 *      Caches results to avoid hitting API rate limits
 *
 * Key concept:
 *      externalUrl - means "open this URL externally" - user's NZB client will catch it
 *      notWebReady: true - tells Stremio it can't play in the web player
 */

import { createRequire } from 'node:module';
import { addonBuilder } from 'stremio-addon-sdk';

const _require = createRequire(import.meta.url);
const { version: APP_VERSION } = _require('../../package.json');
import NodeCache from 'node-cache';
import { withStepRef, logStep, timeStepSync } from '../utils/stepTiming.js';
import { startProcessTrace } from '../utils/processTrace.js';
import { config } from '../config/index.js';
import { SEARCH_CACHE_TTL_SECONDS } from '../config/fixedValues.js';
import { SEARCH_SWITCHES } from '../config/searchSwitches.js';
import { clearFallbackGroups, addToFallbackGroup, clearTimeoutEntries, headStart, listAsked, isPlayEntryActive, clearResolvedSessions, type FallbackCandidate } from '../play/index.js';
import { sessionKeyOf, makePlayContext, type PlayContext } from '../play/playContext.js';
import { resolveTitle, type ResolvedTitleInfo } from './titleResolver.js';
import { kaijuSearch, type SearchContext, type KaijuAnswer } from './searchOrchestrator.js';
import { deduplicateAndPreFilter, applyUserFilters } from './resultProcessor.js';
import { flowTitleOf, markSources, type FlowTitle } from '../parsers/searchFlow.js';
import { waysOf, releaseSourcesOf } from './kaijuSearch.js';
import { verifiedMarks } from './verifiedMarks.js';
import { buildStreams, candidatesOf } from './streamBuilder.js';
import { recall } from '../play/sourceMemory.js';
import { showOf, rememberedWay } from '../play/searchMemory.js';
import { ASKED_OTHER_NAMES } from '../anime/otherNames.js';
import type { ReleaseSource } from '../play/types.js';
import { requestContext } from '../requestContext.js';
import { parseAnimeId, resolveAnimeId } from '../anime/animeIdResolver.js';
import { isDatabaseLoaded, lookupByImdbId } from '../anime/animeDatabase.js';
import { animeNumbers } from '../anime/animeNumbering.js';
import { resolveEpisodeCountFromTvdbId, resolveTmdbExternalIds } from '../idResolver.js';
import { getSelfUrl } from '../utils/selfUrl.js';

// Create cache for search results
// Use stdTTL: 0 (no expiry) and manage TTL per-entry via cache.set() so runtime changes take effect
const cache = new NodeCache({ stdTTL: 0 });

/**
 * A slower indexer's answer still out (#301), by search cache key: the list cache holds the fast answer alone until
 * it comes, so a list served from the cache meanwhile takes the late Sources from here (spec #298's review, Codex 2).
 * Resolves to the whole answer's raw results (undefined when it failed); gone once it is cached.
 */
type LateRaw = { rawResults: any[]; deprioritizedPacks: any[] };
const pendingLate = new Map<string, Promise<LateRaw | undefined>>();

/** Forget every saved search (and what hangs on them); returns how many searches were saved. */
export function clearSearchCache(): number {
  const searches = cache.keys().length;
  cache.flushAll();
  pendingLate.clear();
  clearFallbackGroups();
  clearTimeoutEntries();
  clearResolvedSessions();
  return searches;
}

// Define addon manifest - tells Stremio what we support
const manifest = {
  id: 'com.kaijuflow.addon',
  version: APP_VERSION,
  name: 'KaijuFlow',
  description: 'Your own Usenet streams: KaijuFlow searches your indexers, checks each release before it plays, and streams it through AltMount. "KaijuFlow \u25B6\uFE0E Play" plays the first release that is checked and ready.',
  logo: '/icon-512.png',
  resources: ['stream'],           // We only provide streams
  types: ['movie', 'series'],      // Support movies and TV shows
  catalogs: [],                    // No catalogs (don't show in discover)
  idPrefixes: ['tt', 'kitsu:', 'mal:', 'anilist:', 'anidb:', 'tvdb:', 'tmdb:'],
  behaviorHints: {
    configurable: true,            // We have a config UI
    configurationRequired: false,  // But it's optional
  },
};

const builder = addonBuilder(manifest);

/**
 * Build the manifest-scoped search cache key. Manifest-scoping prevents
 * cross-manifest cache collisions in multi-tenant deployments.
 */
export function buildSearchCacheKey(manifestKey: string, type: string, id: string, cfg: typeof config): string {
  const easynewsSuffix = cfg.easynewsEnabled ? ':en' : '';
  if (cfg.indexManager === 'prowlarr' || cfg.indexManager === 'nzbhydra') {
    const syncedEnabled = (cfg.syncedIndexers || []).filter(i => i.enabledForSearch);
    const syncedFingerprint = syncedEnabled
      .map(i => `${i.id}:${waysOf(type === 'movie' ? 'movie' : 'tv', i.capabilities).join('+')}`)
      .join(',');
    return `${manifestKey}:stream:${type}:${id}:${cfg.indexManager}:${syncedFingerprint}${easynewsSuffix}`;
  }
  const enabledIndexers = cfg.indexers.filter(i => i.enabled);
  const methodsFingerprint = enabledIndexers
    .map(i => `${i.name}:${waysOf(type === 'movie' ? 'movie' : 'tv', i.caps).join('+')}`)
    .join(',');
  return `${manifestKey}:stream:${type}:${id}:${methodsFingerprint}${easynewsSuffix}`;
}

/**
 * Resolve title metadata and assemble the SearchContext used by all downstream
 * searchers (indexer, EasyNews).
 *
 * Anime via Kitsu/MAL/AniList/AniDB without IMDB mappings uses a synthetic
 * titleInfo (no Cinemeta lookup) and only augments via TVDB when a TVDB ID is
 * provided directly. See the inline comments in the anime branch for the
 * Cinemeta-cumulative caveat.
 */
/** A show's TVDB id: the request's, the anime database's for an anime id, or the offline lists' for its IMDb id. */
const showTvdbIdOf = (imdbId: string, tvdbIdFromRequest: number | undefined, animeResolved: ReturnType<typeof resolveAnimeId>): number | undefined =>
  tvdbIdFromRequest ?? (animeResolved?.tvdbId ? parseInt(animeResolved.tvdbId, 10) : undefined) ?? lookupByImdbId(imdbId)?.tvdbId;

async function resolveTitleAndBuildSearchCtx(args: {
  type: string;
  imdbId: string;
  season: number | undefined;
  episode: number | undefined;
  animeId: ReturnType<typeof parseAnimeId>;
  animeResolved: ReturnType<typeof resolveAnimeId>;
  tvdbIdFromRequest?: number;
}): Promise<{ titleInfo: ResolvedTitleInfo; searchCtx: SearchContext }> {
  const { type, imdbId, season, episode, animeId, animeResolved, tvdbIdFromRequest } = args;

  let titleInfo: ResolvedTitleInfo;
  if (animeResolved && !animeResolved.imdbId && animeResolved.title) {
    titleInfo = {
      title: animeResolved.title,
      cinemetaTitle: animeResolved.title,
      year: animeResolved.year,
      country: 'Japan',
      genres: ['Animation'],
      isAnime: true,
      episodesInSeason: undefined,
      priorSeasonsEpisodeCount: undefined,
      absoluteEpisodeNumber: undefined,
      tvdbPriorSeasonsCount: undefined,
      additionalTitles: undefined,
      runtime: undefined,
      episodeName: undefined,
      hasRemake: undefined,
      titleYear: undefined,
    };
    // Synthetic path has no imdbId, so resolveTitle's eager TVDB call doesn't
    // fire. When animeResolved gives us a TVDB ID directly, fetch the same
    // series data so anime via Kitsu/MAL/AniList/AniDB without IMDB mappings
    // gets full feature parity (absolute-fallback chain, bitrate display,
    // season-pack episode-size estimation). Cinemeta cumulative tier is
    // structurally unavailable on this path (no imdbId to query).
    if (animeResolved.tvdbId && season !== undefined) {
      const tvdbIdNum = parseInt(animeResolved.tvdbId, 10);
      if (Number.isFinite(tvdbIdNum) && tvdbIdNum > 0) {
        const tvdbResult = await resolveEpisodeCountFromTvdbId(tvdbIdNum, season, episode);
        if (tvdbResult) {
          titleInfo.episodesInSeason = tvdbResult.count;
          if (tvdbResult.runtime) titleInfo.runtime = tvdbResult.runtime;
          if (tvdbResult.episodeName) titleInfo.episodeName = tvdbResult.episodeName;
          if (tvdbResult.absoluteNumber) titleInfo.absoluteEpisodeNumber = tvdbResult.absoluteNumber;
          if (tvdbResult.priorSeasonsCount !== undefined) titleInfo.tvdbPriorSeasonsCount = tvdbResult.priorSeasonsCount;
        }
      }
    }
  } else {
    titleInfo = await resolveTitle(type, imdbId, season, episode, tvdbIdFromRequest);
    if (animeId) {
      titleInfo.isAnime = true;
    }
  }

  // An anime episode's numbers (#384): counted straight through, and its own cour's (the Anime-Lists offsets of its
  // TVDB show).
  const showTvdbId = showTvdbIdOf(imdbId, tvdbIdFromRequest, animeResolved);
  const numbers = titleInfo.isAnime && type === 'series'
    ? animeNumbers({ season, episode, absoluteEpisodeNumber: titleInfo.absoluteEpisodeNumber, tvdbPriorSeasonsCount: titleInfo.tvdbPriorSeasonsCount, priorSeasonsEpisodeCount: titleInfo.priorSeasonsEpisodeCount, tvdbId: showTvdbId })
    : undefined;
  // A later season the Anime-Lists give no own entry for: AniList's season entry in its own numbering (#385).
  if (numbers && !numbers.own && titleInfo.anilistSeason) numbers.own = { ...titleInfo.anilistSeason, from: 'anilist' };

  // Search memory (#387): the way that found the show's last played Source. Its name takes one of the 3 name slots of
  // a title asked by its other names (an anime, a foreign title, #386), the last one's, even when outside this
  // episode's top 3 (the name it pushes out stays Search Flow's proof).
  const show = type === 'series' ? showOf(imdbId, showTvdbId) : undefined;
  const way = rememberedWay(show);
  let { additionalTitles, knownNames } = titleInfo;
  const nameOrigins = { ...(titleInfo.nameOrigins ?? {}) };
  if (way && way.name !== titleInfo.title) {
    if ((titleInfo.isAnime || titleInfo.askOtherNames) && !(additionalTitles ?? []).includes(way.name)) {
      const kept = (additionalTitles ?? []).slice(0, ASKED_OTHER_NAMES - 1);
      const pushedOut = (additionalTitles ?? []).slice(ASKED_OTHER_NAMES - 1);
      additionalTitles = [...kept, way.name];
      knownNames = [...pushedOut, ...(knownNames ?? []).filter(n => n !== way.name)];
    }
    nameOrigins[way.name] = way.from;
  }

  const searchCtx: SearchContext = {
    type, imdbId,
    title: titleInfo.title,
    year: titleInfo.year,
    country: titleInfo.country,
    season, episode,
    episodesInSeason: titleInfo.episodesInSeason,
    priorSeasonsEpisodeCount: titleInfo.priorSeasonsEpisodeCount,
    absoluteEpisodeNumber: titleInfo.absoluteEpisodeNumber,
    tvdbPriorSeasonsCount: titleInfo.tvdbPriorSeasonsCount,
    additionalTitles,
    ...(Object.keys(nameOrigins).length > 0 ? { nameOrigins } : {}),
    isAnime: titleInfo.isAnime,
    askOtherNames: titleInfo.askOtherNames,
    titleYear: titleInfo.titleYear,
    searchAliases: titleInfo.searchAliases,
    episodeAired: titleInfo.episodeAired,
    knownNames,
    runtime: titleInfo.runtime,
    animeResolvedIds: animeResolved ?? undefined,
    tvdbIdFromRequest,
    ...(numbers && (numbers.absolute !== undefined || numbers.own) ? { animeNumbers: numbers } : {}),
    ...(show && way ? { remembered: { show, way } } : {}),
  };

  return { titleInfo, searchCtx };
}

/** What the list's `list` step line says of the list (#249, #301): cached or searched, how many Streams, and the
 *  indexers it went out without. */
type ListLine = { cache?: 'hit' | 'miss'; streams?: number; not_waited_for?: string[] };

// Stream handler - called when user wants to watch something
builder.defineStreamHandler(({ type, id }) => withStepRef(id, async () => {
  // The list's own step line (#249): the whole request with a trace of the process meanwhile, written after the
  // answer is handed back (one turn later, so the trace counts the list's last collection and never delays the
  // answer). `cache` says whether the search was cached.
  const t0 = performance.now();
  const endTrace = startProcessTrace();
  const listLine: ListLine = {};
  const answer = await streamList(type, id, listLine);
  const ms = performance.now() - t0;
  setImmediate(() => logStep({ step: 'list', ms, ...listLine, ...endTrace() }));
  return answer;
}));

async function streamList(type: string, id: string, listLine: ListLine): Promise<{ streams: any[] }> {
  try {
    // Parse the ID: check for anime ID prefixes first, then tvdb:, then IMDB
    const animeId = parseAnimeId(id);
    let imdbId: string;
    let season: number | undefined;
    let episode: number | undefined;
    let animeResolved: ReturnType<typeof resolveAnimeId> = null;
    let tvdbIdFromRequest: number | undefined;

    if (animeId) {
      // Anime ID (kitsu:, mal:, anilist:, anidb:)
      if (!isDatabaseLoaded()) {
        console.warn(`⚠️  Anime ID ${id} received but anime databases not loaded — returning empty`);
        return { streams: [] };
      }
      animeResolved = resolveAnimeId(animeId);
      if (!animeResolved || (!animeResolved.imdbId && !animeResolved.title)) {
        console.warn(`⚠️  Could not resolve anime ID ${id} — no mapping found`);
        return { streams: [] };
      }
      imdbId = animeResolved.imdbId || `${animeId.prefix}:${animeId.id}`;
      season = animeResolved.season;
      episode = animeResolved.episode;
    } else if (id.startsWith('tvdb:')) {
      // Direct TVDB ID: tvdb:NNN or tvdb:NNN:S:E (movies and series)
      const parts = id.split(':');
      const numericTvdb = parseInt(parts[1] ?? '', 10);
      if (!Number.isFinite(numericTvdb) || numericTvdb <= 0) {
        console.warn(`⚠️  Malformed tvdb ID: ${id}`);
        return { streams: [] };
      }
      if (!config.searchConfig?.tvdbApiKey) {
        console.warn(`⚠️  tvdb: prefix received but TVDB API key not configured, returning empty`);
        return { streams: [] };
      }
      tvdbIdFromRequest = numericTvdb;
      // Use !== undefined so '0' (TVDB specials season) survives the truthy check.
      season  = parts[2] !== undefined && parts[2] !== '' ? parseInt(parts[2], 10) : undefined;
      episode = parts[3] !== undefined && parts[3] !== '' ? parseInt(parts[3], 10) : undefined;
      // Synthetic content-id for cache/bypass/log key strings. Never passed to
      // IMDB-keyed external APIs; the title resolver branches on tvdbIdHint and
      // skips Cinemeta/TMDB on this path.
      imdbId = `tvdb:${numericTvdb}`;
    } else if (id.startsWith('tmdb:')) {
      // Direct TMDB id: tmdb:NNN[:S:E] (emitted by catalog addons that key on
      // tmdb ids). Indexers can't search TV by tmdb id, and movies resolve
      // better through the imdb pipeline, so look up the record's external ids
      // once and delegate: imdb when present (movies + most series), else tvdb
      // for series.
      const parts = id.split(':');
      const numericTmdb = parseInt(parts[1] ?? '', 10);
      if (!Number.isFinite(numericTmdb) || numericTmdb <= 0) {
        console.warn(`⚠️  Malformed tmdb ID: ${id}`);
        return { streams: [] };
      }
      if (!config.searchConfig?.tmdbApiKey) {
        console.warn(`⚠️  tmdb: prefix received but TMDB API key not configured, returning empty`);
        return { streams: [] };
      }
      // Use !== undefined so '0' (specials season) survives the truthy check.
      season  = parts[2] !== undefined && parts[2] !== '' ? parseInt(parts[2], 10) : undefined;
      episode = parts[3] !== undefined && parts[3] !== '' ? parseInt(parts[3], 10) : undefined;
      const ext = await resolveTmdbExternalIds(numericTmdb, type === 'series' ? 'series' : 'movie');
      if (ext?.imdbId) {
        imdbId = ext.imdbId;
        console.log(`🆔 tmdb:${numericTmdb} → imdb ${imdbId}, using IMDB pipeline`);
      } else if (type === 'series' && ext?.tvdbId) {
        tvdbIdFromRequest = ext.tvdbId;
        imdbId = `tvdb:${ext.tvdbId}`;
        console.log(`🆔 tmdb:${numericTmdb} → tvdb ${ext.tvdbId}, using TVDB pipeline`);
      } else {
        console.warn(`⚠️  tmdb:${numericTmdb}: no imdb/tvdb mapping resolved, returning empty`);
        return { streams: [] };
      }
    } else {
      // Standard IMDB ID: tt1234567 or tt1234567:1:1
      const parts = id.split(':');
      imdbId = parts[0];
      season = parts[1] ? parseInt(parts[1], 10) : undefined;
      episode = parts[2] ? parseInt(parts[2], 10) : undefined;
    }

    // Manifest-scoped cache key.
    const requestManifestKey = requestContext.getStore()?.manifestKey || '';
    const cacheKey = buildSearchCacheKey(requestManifestKey, type, id, config);

    // The Play entry's session for this title. Another title's unfinished Walk ends here, before this list's search (#244).
    listAsked(sessionKeyOf(requestManifestKey, type, imdbId, season, episode));

    // === SHARED: Filter dead NZBs from raw results ===
    const filterDeadFromRaw = (results: any[], play: PlayContext, quiet = false) => {
      const SELF_URL = getSelfUrl(); // must match the EasyNews NZB URLs the play side marks dead
      const manifestKey = requestContext.getStore()?.manifestKey || '';
      const isDead = (nzbUrl: string, title: string, sources?: ReleaseSource[]) => recall({ nzbUrl, title, sources }, play).dead !== undefined;
      const before = results.length;
      const removed: { title: string; indexer: string }[] = [];
      const filtered = results.filter(r => {
        let dead: boolean;
        if (r.easynewsMeta) {
          const meta = r.easynewsMeta;
          const nzbParams = new URLSearchParams({ hash: meta.hash, filename: meta.filename, ext: meta.ext });
          if (meta.sig) nzbParams.set('sig', meta.sig);
          dead = isDead(`${SELF_URL}/${manifestKey}/easynews/nzb?${nzbParams.toString()}`, r.title);
        } else {
          // A Release is dead when one of its Sources carries the Release's mark (#300).
          dead = isDead(r.link, r.title, releaseSourcesOf(r));
        }
        if (dead) removed.push({ title: r.title, indexer: r.indexerName || r.origin });
        return !dead;
      });
      if (filtered.length < before && !quiet) {
        console.log(`🚫 Filtered ${before - filtered.length} dead NZB(s) from results (${filtered.length} remaining)`);
        for (const { title, indexer } of removed) console.log(`   ✂️  "${title}" [${indexer}]`);
      }
      return filtered;
    };

    // === SHARED: the Head start (#206): the Play entry's check and prepare begin when the list is asked for ===
    // On-tile-selection turns it off: the Play entry's Walk waits for its press (the lobby in streamHandler.ts).
    const headStartOn = () => isPlayEntryActive() && !!config.play && config.play.whenToResolve !== 'on-tile-selection';
    // `more`: the whole list's candidates, when a slower indexer is still to answer (#301).
    const startHeadStart = (fallbackCandidates: any[] | undefined, play: PlayContext, more?: Promise<FallbackCandidate[]>) => {
      // Head start (#206): the list goes out now; the Play entry's check and prepare begin in the background.
      if (headStartOn()) timeStepSync({ step: 'head_start' }, () => headStart(play, fallbackCandidates ?? [], config.play!, more));
    };

    // === SHARED: Process from raw results → streams (filter, sort, build) ===
    type TitleMeta = { episodesInSeason?: number; episodeAired?: string; now: number; runtime?: number; flow?: FlowTitle };
    // The play context (#246): made here, stored with the list's fallback group, read by every play of it.
    const playOf = (titleMeta: TitleMeta) => makePlayContext({
      manifestKey: requestManifestKey, type, imdbId, season, episode,
      aired: titleMeta.episodeAired, episodesInSeason: titleMeta.episodesInSeason, flow: titleMeta.flow,
      show: type === 'series' ? showOf(imdbId, showTvdbIdOf(imdbId, tvdbIdFromRequest, animeResolved)) : undefined,
    });
    // A list's raw results as the list holds them, dead marks and the user's filters and sort applied, without the
    // list's step lines or logs.
    const keptOf = (rawResults: any[], deprioritizedPacks: any[], titleMeta: TitleMeta, play: PlayContext): any[] =>
      applyUserFilters(filterDeadFromRaw(rawResults, play, true), filterDeadFromRaw(deprioritizedPacks, play, true), { quiet: true });
    // The Walk's candidates of a list's raw results, with no fallback group made (#301: the late Sources).
    const candidatesFromRaw = (rawResults: any[], deprioritizedPacks: any[], titleMeta: TitleMeta, play: PlayContext): FallbackCandidate[] =>
      candidatesOf(keptOf(rawResults, deprioritizedPacks, titleMeta, play));
    // A list's late Sources (#301): the whole answer's candidates, given to the list's fallback group (its entries keep
    // their places) and returned for the running Walk. The list's own candidates when the answer failed.
    const lateCandidates = (late: Promise<LateRaw | undefined>, titleMeta: (now: number) => TitleMeta, play: PlayContext,
      fallbackGroupId: string | undefined, fallbackCandidates: FallbackCandidate[] | undefined): Promise<FallbackCandidate[]> =>
      late.then(raw => {
        if (!raw) return fallbackCandidates ?? [];
        const candidates = candidatesFromRaw(raw.rawResults, raw.deprioritizedPacks, titleMeta(Date.now()), play);
        if (fallbackGroupId) addToFallbackGroup(fallbackGroupId, candidates);
        return candidates;
      });

    const processFromRaw = async (rawResults: any[], deprioritizedPacks: any[], titleMeta: TitleMeta) => {
      const play = playOf(titleMeta);

      // Filter dead NZBs from both main results AND deprioritized packs — yearless
      // season packs of remade shows take the deprioritized path (applyRemakeFilter)
      // and would otherwise bypass the dead-NZB DB.
      // Step lines (#249): the filters (dead marks and the user's filters) and the sort, apart.
      const filterStart = performance.now();
      const timings = { sortMs: 0 };
      let allResults = filterDeadFromRaw(rawResults, play);
      const filteredDeprioritizedPacks = filterDeadFromRaw(deprioritizedPacks, play);

      // Apply current user filter/sort preferences (deprioritized packs appended after sort)
      allResults = applyUserFilters(allResults, filteredDeprioritizedPacks, { timings });
      logStep({ step: 'list_filter', ms: performance.now() - filterStart - timings.sortMs, results: rawResults.length + deprioritizedPacks.length, kept: allResults.length });
      logStep({ step: 'list_sort', ms: timings.sortMs });

      // No health check here (#191): the list goes out at once, unchecked; each
      // Source is checked when it is about to be played (Play-time check, #190).
      // Only EasyNews results carry a verified mark, made afresh each time.

      // Build streams
      // Build streams (and the list's fallback group, written once)
      const { streams, fallbackCandidates, fallbackGroupId } = timeStepSync({ step: 'list_build' }, () => buildStreams({
        allResults,
        healthResults: verifiedMarks(allResults),
        play,
        now: titleMeta.now,
        runtime: titleMeta.runtime,
      }), out => ({ streams: out.streams.length }));

      return { streams, fallbackCandidates, fallbackGroupId, play };
    };

    // Check cache first (always on, a fixed time: #334)
    {
      const cached = cache.get<{ rawResults: any[]; deprioritizedPacks: any[]; _meta: { type: string; season?: number; episode?: number; episodesInSeason?: number; episodeAired?: string; runtime?: number; flow?: FlowTitle } }>(cacheKey);
      if (cached) {
        console.log(`💾 Cache hit for ${type} ${imdbId}`);

        const now = Date.now();

        // Re-apply filters and sort, and build streams with current settings
        const cachedMeta = (at: number): TitleMeta => ({ episodesInSeason: cached._meta.episodesInSeason, episodeAired: cached._meta.episodeAired, now: at, runtime: cached._meta.runtime, flow: cached._meta.flow });
        const { streams, fallbackCandidates, fallbackGroupId, play } = await processFromRaw(cached.rawResults, cached.deprioritizedPacks || [], cachedMeta(now));

        // The cache holds only the fast indexer's answer while a slower one is still out (#301): its Sources join this
        // list's fallback group and its Walk when they come.
        const late = pendingLate.get(cacheKey);
        startHeadStart(fallbackCandidates, play, late && lateCandidates(late, cachedMeta, play, fallbackGroupId, fallbackCandidates));
        Object.assign(listLine, { cache: 'hit', streams: streams.length });
        return { streams };
      }
    }

    {
      const searchHeader = `🔍 Searching for ${type} ${imdbId}${season !== undefined ? ` S${season}E${episode}` : ''} [${config.indexManager}]`;
      console.log('');
      console.log('');
      console.log('╔' + '═'.repeat(70));
      console.log(`║  ${searchHeader}`);
      console.log('╚' + '═'.repeat(70));
      console.log('');
    }
    console.log('═══ Title Resolution ' + '═'.repeat(42));

    // === STEP 1: TITLE RESOLUTION + STEP 2 SEARCH CONTEXT ===
    const { titleInfo, searchCtx } = await resolveTitleAndBuildSearchCtx({
      type, imdbId, season, episode, animeId, animeResolved, tvdbIdFromRequest,
    });

    const flowTitle = flowTitleOf(searchCtx);
    const titleMeta = (now: number): TitleMeta => ({ episodesInSeason: titleInfo.episodesInSeason, episodeAired: titleInfo.episodeAired, now, runtime: titleInfo.runtime, flow: flowTitle });
    // A source of the title lookup that missed its limit is kept for the title's next request (#382), a replay of this
    // episode too (story 15, r2-5): once its facts are in, this list, asked without them, leaves the cache and is not
    // cached again (an empty one would stay 2.5 h).
    let lateFactsIn = false;
    void titleInfo.lateFacts?.then(got => {
      if (!got) return;
      lateFactsIn = true;
      cache.del(cacheKey);
      console.log(`⏱️  Title lookup: a late answer came for ${type} ${id}; its list is searched again when asked`);
    });
    // An answer of Kaiju Search as the list holds it (and caches it): every Source tagged with its origin, deduped,
    // pre-filtered (content-dependent) and marked by Search Flow (#282: The Play entry's Walk tries the sure ones first).
    const rawOf = (answer: KaijuAnswer, logged: boolean) => {
      // Tag indexer/easynews results with origin so downstream code can route correctly.
      // (Searchers don't currently emit origin natively; we tag at orchestrator level.)
      const tagOrigin = (r: any, origin: 'indexer' | 'easynews'): any =>
        r.origin ? r : { ...r, origin };
      const allRawResults: any[] = [
        ...answer.indexer.map(r => tagOrigin(r, 'indexer')),
        ...answer.easynews.map(r => tagOrigin(r, 'easynews')),
      ];
      if (logged) {
        console.log('');
        console.log('═══ Results Processing ' + '═'.repeat(40));
        console.log(`📊 Found ${allRawResults.length} total results (indexer: ${answer.indexer.length}, easynews: ${answer.easynews.length})`);
      }
      const deduped = deduplicateAndPreFilter(allRawResults, titleInfo.hasRemake, titleInfo.episodeName, titleInfo.year, titleInfo.titleYear);
      return { rawResults: markSources(deduped.results, flowTitle), deprioritizedPacks: markSources(deduped.deprioritizedPacks, flowTitle) };
    };
    // Cache raw results + deprioritized packs (filters, sorts and marks reapply on cache hits).
    const cacheList = (rawResults: any[], deprioritizedPacks: any[]) => {
      if (lateFactsIn) return;
      const skipEmptyCache = !SEARCH_SWITCHES.cacheEmptyResults && rawResults.length === 0;
      if (!skipEmptyCache) {
        cache.set(cacheKey, {
          rawResults,
          deprioritizedPacks,
          _meta: { type, season, episode, episodesInSeason: titleInfo.episodesInSeason, episodeAired: titleInfo.episodeAired, runtime: titleInfo.runtime, flow: flowTitle },
        }, SEARCH_CACHE_TTL_SECONDS);
      } else {
        console.log(`⏭️  Skipping cache write — 0 results for ${type} ${imdbId}`);
      }
    };

    // Kaiju Search (#285): every indexer by ID and by name, and EasyNews, at once. The list goes out as soon as an
    // indexer's answer holds a sure Source the list keeps (#301; its dedup, dead marks and the user's filters applied,
    // spec #298's review P7); a slower indexer's Sources come later (`late`).
    const listed = (releases: any[]) => {
      const meta = titleMeta(Date.now());
      const raw = rawOf({ indexer: releases, easynews: [] }, false);
      return keptOf(raw.rawResults, raw.deprioritizedPacks, meta, playOf(meta));
    };
    const answer = await kaijuSearch(searchCtx, { listed });

    // === STEP 3: DEDUP + CONTENT-DEPENDENT PRE-FILTERING (cacheable) ===
    const { rawResults, deprioritizedPacks } = rawOf(answer, true);

    // === STEP 4: FILTER, SORT, BUILD (user-preference-dependent; no health check, #191) ===
    const { streams, fallbackCandidates, fallbackGroupId, play } = await processFromRaw(rawResults, deprioritizedPacks, titleMeta(Date.now()));
    cacheList(rawResults, deprioritizedPacks);

    if (answer.late) {
      // Late Sources (#301): every indexer's answer, kept for the next list request of this title (cached; until then
      // pendingLate, for a list served from the cache meanwhile), given to the running Walk and to the list's fallback
      // group (the list's entries keep their places).
      const pending: Promise<LateRaw | undefined> = answer.late.then(late => {
        const raw = rawOf(late, false);
        cacheList(raw.rawResults, raw.deprioritizedPacks);
        console.log(`⏩ Late answer for ${type} ${imdbId}: ${late.indexer.length} indexer Release(s), the list had ${answer.indexer.length}`);
        return raw;
      }).catch(err => {
        console.error('❌ Late indexer answer failed:', err);
        return undefined;
      }).finally(() => { if (pendingLate.get(cacheKey) === pending) pendingLate.delete(cacheKey); });
      pendingLate.set(cacheKey, pending);
      startHeadStart(fallbackCandidates, play, lateCandidates(pending, titleMeta, play, fallbackGroupId, fallbackCandidates));
    } else {
      startHeadStart(fallbackCandidates, play);
    }

    // The indexers the list went out without (#301), by name: none when it waited for every one.
    Object.assign(listLine, { cache: 'miss', streams: streams.length, ...(answer.notWaitedFor ? { not_waited_for: answer.notWaitedFor } : {}) });
    return { streams };
  } catch (error) {
    console.error('❌ Stream handler error:', error);
    return { streams: [] };
  }
}

/**
 * A title's Sources as its list ranks them, top first (setup's Try it, #328): the list's own search, dedup and pre-filter,
 * Search Flow marks and the viewer's Results filters and sort, waiting for every indexer. It builds no list, keeps
 * nothing in the search cache and starts no Head start: only the top Source's Play-time check follows, by the caller.
 */
export async function findSources(type: 'movie' | 'series', imdbId: string): Promise<{ title?: string; year?: string; sources: FallbackCandidate[] }> {
  const { titleInfo, searchCtx } = await resolveTitleAndBuildSearchCtx({
    type, imdbId, season: undefined, episode: undefined, animeId: null, animeResolved: null,
  });
  const flowTitle = flowTitleOf(searchCtx);
  const first = await kaijuSearch(searchCtx);
  const answer = first.late ? await first.late : first;
  const all = [
    ...answer.indexer.map(r => (r.origin ? r : { ...r, origin: 'indexer' })),
    ...answer.easynews.map(r => (r.origin ? r : { ...r, origin: 'easynews' })),
  ];
  const deduped = deduplicateAndPreFilter(all, titleInfo.hasRemake, titleInfo.episodeName, titleInfo.year, titleInfo.titleYear);
  const kept = applyUserFilters(markSources(deduped.results, flowTitle), markSources(deduped.deprioritizedPacks, flowTitle), { quiet: true });
  return { title: titleInfo.title, year: titleInfo.year, sources: candidatesOf(kept) };
}

export { manifest as addonManifest };
export default builder.getInterface();
