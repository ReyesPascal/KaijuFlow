/**
 * An anime episode's numbers (spec #369, #384): the episode counted straight through (fansubs' "One Piece - 1071"), and,
 * for a later cour or a season numbered on its own, the anime's own entry with the episode in it (AniDB's numbering:
 * "Spy x Family Part 2 - 02" for TVDB's S01E14), from the Anime-Lists offsets (already downloaded with the offline
 * anime lists). Kaiju Search asks an anime by both from its first search, and Search Flow takes a fit to either as
 * proof.
 */

import { getAnimeListsByTvdbId, getManamiByAnidbId } from './animeDatabase.js';

/** An anime's own entry for the requested episode: AniDB's anime (a cour or season of its own), its name (Manami's),
 *  and the episode in it. */
export interface OwnNumbering { anidbId: number; name: string; episode: number }

export interface AnimeNumbers {
  /** The episode counted straight through, when known. */
  absolute?: number;
  /** The episode in its own entry, when that entry numbers it otherwise than `absolute`. */
  own?: OwnNumbering;
}

/**
 * The episode counted straight through: TVDB's own absolute number, else the episodes of the seasons before it (TVDB's
 * count, then Cinemeta's) plus the episode. A first season counts from 1; a later one with no count before it is not known.
 */
export function absoluteOf(n: { season?: number; episode?: number; absoluteEpisodeNumber?: number; tvdbPriorSeasonsCount?: number; priorSeasonsEpisodeCount?: number }): number | undefined {
  if (n.season === undefined || n.episode === undefined || n.season < 1) return undefined;
  if (typeof n.absoluteEpisodeNumber === 'number') return n.absoluteEpisodeNumber;
  if (typeof n.tvdbPriorSeasonsCount === 'number') return n.tvdbPriorSeasonsCount + n.episode;
  if (typeof n.priorSeasonsEpisodeCount === 'number') return n.priorSeasonsEpisodeCount + n.episode;
  return n.season === 1 ? n.episode : undefined;
}

/**
 * The anime's own entry for TVDB's season and episode, from the Anime-Lists offsets: the entry of that TVDB season
 * whose episode offset is the largest below the episode (a split cour's second half starts after its offset). Undefined
 * when the show has no entry for the season, or the episode is the entry's own with no offset (its numbering is the
 * season's), or Manami has no name for it.
 */
export function ownNumbering(tvdbId: number, season: number, episode: number): OwnNumbering | undefined {
  const entries = getAnimeListsByTvdbId(tvdbId).filter(e => e.defaultTvdbSeason === season && season > 0);
  const offsetOf = (e: { episodeOffset?: number }) => e.episodeOffset ?? 0;
  const entry = entries.filter(e => offsetOf(e) < episode).sort((a, b) => offsetOf(b) - offsetOf(a))[0];
  if (!entry || offsetOf(entry) === 0) return undefined;
  const name = getManamiByAnidbId(entry.anidbId)?.title;
  if (!name) return undefined;
  return { anidbId: entry.anidbId, name, episode: episode - offsetOf(entry) };
}

/** An anime episode's numbers: counted straight through, and its own entry's when it has one. */
export function animeNumbers(n: Parameters<typeof absoluteOf>[0] & { tvdbId?: number }): AnimeNumbers {
  const absolute = absoluteOf(n);
  const own = n.tvdbId && n.season !== undefined && n.episode !== undefined ? ownNumbering(n.tvdbId, n.season, n.episode) : undefined;
  return { ...(absolute !== undefined ? { absolute } : {}), ...(own && own.episode !== absolute ? { own } : {}) };
}
