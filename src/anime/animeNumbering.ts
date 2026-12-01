/**
 * An anime episode's numbers (spec #369, #384): the episode counted straight through (fansubs' "One Piece - 1071"), and,
 * for a later cour or a season numbered on its own, the anime's own entry with the episode in it (AniDB's numbering:
 * "Spy x Family Part 2 - 02" for TVDB's S01E14), from the Anime-Lists offsets (already downloaded with the offline
 * anime lists). Kaiju Search asks an anime by both from its first search, and Search Flow takes a fit to either as
 * proof.
 */

import { getAnimeListsByTvdbId, getManamiByAnidbId } from './animeDatabase.js';

/** An anime's own entry for the requested episode: AniDB's anime (a cour or season of its own), its name (Manami's),
 *  and the episode in it; or, when the Anime-Lists give none, AniList's season entry (`from: 'anilist'`, #385). */
export interface OwnNumbering { anidbId?: number; name: string; episode: number; from?: 'manami' | 'anilist' }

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

/** An anime's own entry for an episode, as AniList's season pick needs it (#385): how many own entries (seasons and
 *  cours, TVDB's specials left out) come before it, and the episode in it. */
export interface SeasonEntry { before: number; episode: number }

/**
 * Which of the anime's own entries holds TVDB's season and episode, from the Anime-Lists offsets: the entries of every
 * season, in order (season, then offset), and the episode within its entry. A show numbered straight through on TVDB
 * (Anime-Lists' season "a") is one entry. A season the Anime-Lists do not hold is one entry.
 */
export function seasonEntry(tvdbId: number | undefined, season: number, episode: number): SeasonEntry {
  const all = tvdbId ? getAnimeListsByTvdbId(tvdbId) : [];
  if (all.some(e => e.defaultTvdbSeason !== undefined && Number.isNaN(e.defaultTvdbSeason))) return { before: 0, episode };
  const own = all.filter(e => (e.defaultTvdbSeason ?? 0) > 0)
    .sort((a, b) => a.defaultTvdbSeason! - b.defaultTvdbSeason! || (a.episodeOffset ?? 0) - (b.episodeOffset ?? 0));
  const offsetOf = (e: { episodeOffset?: number }) => e.episodeOffset ?? 0;
  const entry = own.filter(e => e.defaultTvdbSeason === season && offsetOf(e) < episode).sort((a, b) => offsetOf(b) - offsetOf(a))[0];
  if (!entry) {
    // A season the lists do not hold yet: the entries before it, and one for each earlier season they do not hold.
    const earlier = own.filter(e => e.defaultTvdbSeason! < season);
    const seasons = new Set(earlier.map(e => e.defaultTvdbSeason)).size;
    return { before: earlier.length + Math.max(0, season - 1 - seasons), episode };
  }
  return { before: own.indexOf(entry), episode: episode - offsetOf(entry) };
}
