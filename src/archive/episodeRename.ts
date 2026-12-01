/**
 * Episode rename for AltMount (#315 part 2, the owner's pick of 2026-11-30).
 *
 * AltMount v0.4.0's Stremio episode matcher reads `S0407` as season 40, so a
 * season pack of loose videos that names the asked episode only as SSEE / SSEEE
 * (no E) is imported and serves nothing (Casebook altmount-ssee-episode-names,
 * kipsilabs/altmount#1096). AltMount names a cleanly named loose video from its
 * NZB subject (a PAR2 name wins only when a file's subject name is obfuscated or
 * has no extension; v0.4.0's importer/parser), so before upload the pack's
 * episode files are renamed SxxEyy in their subjects (`altMountEpisodeNames`).
 *
 * As with Unscramble (ADR 0005), only file names inside NZB subjects change:
 * the rest of the NZB text is kept byte for byte.
 */

import { extractFilename, isVideoFile } from '../health/fileClassifier.js';
import { altMountEpisodeNames } from '../health/altmountPassRule.js';
import { xmlEscape, xmlUnescape } from './unscramble.js';

/**
 * The NZB with its loose video files' episode names written as AltMount v0.4.0
 * reads them for season `season`, episode `episode`; `renamed`: how many file
 * names changed (0: the NZB comes back as it was).
 */
export function renameEpisodeFiles(nzb: string, season: number, episode: number): { nzb: string; renamed: number } {
  const videos: { start: number; end: number; raw: string; name: string }[] = [];
  for (const m of nzb.matchAll(/<file\b[^>]*?\bsubject\s*=\s*"([^"]*)"[^>]*>/dg)) {
    const subject = xmlUnescape(m[1]);
    if (!isVideoFile(subject)) continue;
    const [start, end] = m.indices![1];
    videos.push({ start, end, raw: m[1], name: extractFilename(subject) });
  }
  const names = altMountEpisodeNames(videos.map(v => v.name), season, episode);
  let out = nzb;
  let renamed = 0;
  // Last first, so the earlier subjects' index ranges hold.
  for (let i = videos.length - 1; i >= 0; i--) {
    const v = videos[i];
    if (names[i] === v.name) continue;
    const oldEscaped = xmlEscape(v.name);
    const at = v.raw.indexOf(oldEscaped);
    const subject = at >= 0
      ? v.raw.slice(0, at) + xmlEscape(names[i]) + v.raw.slice(at + oldEscaped.length)
      : xmlEscape(xmlUnescape(v.raw).replace(v.name, names[i]));
    out = out.slice(0, v.start) + subject + out.slice(v.end);
    renamed++;
  }
  return { nzb: out, renamed };
}
