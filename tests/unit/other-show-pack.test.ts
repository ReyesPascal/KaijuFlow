// A yearless season pack of a same-named other show (#346, Casebook yearless-pack-of-another-show): when the name
// search finds the title's name tagged with another year (another show holds the name), a season pack that names no
// year cannot be told apart from that show's, so Kaiju Search leaves it out of the list.
// The fakes answer with what the indexers answered in the quick check of 2026-12-01 for the 2005 telenovela Soul Mate
// S01E71 (tt0476078): the release names and sizes of its name-search lines, in
// tools/brain/fixtures/2026-12-01-episode-match/05-soul-mate-s01e71/steps.jsonl. KaijuFlow kept the BLOOM pack of the
// 2026 Netflix Soul Mate (its 8 episodes) as sure, and AltMount found no episode 71 in it.
// Run: npm run test:unit
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { configData } from '../../src/config/index.ts';
import { kaijuSearch, type SearchContext } from '../../src/addon/searchOrchestrator.ts';
import { item, rss, quiet, plainSettings, twoIndexers } from './fake-indexers.ts';

const STEPS = 'tools/brain/fixtures/2026-12-01-episode-match/05-soul-mate-s01e71/steps.jsonl';
const BLOOM = 'Soul.Mate.S01.720p.NF.WEB-DL.DDP5.1.H.264-BLOOM';
const GB = 1_000_000_000;

/** What one indexer's name search answered in the check: each release with its size (one the line gives no size to,
 *  a dropped one, at 1 GB). */
function answered(indexer: string): { release: string; size: number }[] {
  const line = fs.readFileSync(STEPS, 'utf8').trim().split('\n').map(l => JSON.parse(l))
    .find(s => s.step === 'search' && s.source === indexer && s.way === 'name');
  return line.results.map((r: { release: string; size?: number }) => ({ release: r.release, size: r.size ?? GB }));
}
const answer = (releases: { release: string; size: number }[], tag: string) =>
  rss(releases.map((r, i) => item(r.release, `${tag}-${i}`, r.size)));

const soulMate: SearchContext = {
  type: 'series', imdbId: 'tt0476078', title: 'Soul Mate', year: '2005', country: 'Brazil', season: 1, episode: 71,
  episodesInSeason: 227, isAnime: false, additionalTitles: [],
};

beforeEach(() => {
  plainSettings();
  // The owner's setup asks for season packs (the pack came from the "Soul Mate S01" query).
  configData.searchConfig = { ...configData.searchConfig, includeSeasonPacks: true };
});

/** Every Release Kaiju Search lists for the title, the late indexer's too. */
async function listed(ctx: SearchContext): Promise<string[]> {
  const first = await quiet(() => kaijuSearch(ctx));
  const all = first.late ? await quiet(() => first.late!) : first;
  return [...first.indexer, ...all.indexer].map(r => r.title);
}

test("Soul Mate S01E71: the 2026 show's yearless BLOOM pack is not listed, since the search found the name tagged 2026", async () => {
  await twoIndexers(answer(answered('NinjaCentral'), 'nc'), answer(answered('DrunkenSlug'), 'ds'));
  const titles = await listed(soulMate);
  assert.ok(!titles.includes(BLOOM), `the BLOOM pack is left out (listed: ${JSON.stringify([...new Set(titles)])})`);
});

test('a yearless season pack is still listed when the search finds the name with no other year', async () => {
  const ours = answered('NinjaCentral').filter(r => !/2026/.test(r.release));
  await twoIndexers(answer(ours, 'nc'), answer([], 'ds'));
  assert.ok((await listed(soulMate)).includes(BLOOM), 'no other show is seen: the pack stays');
});

test("the title's own year (within one) and an air date are not another show's year", async () => {
  const ours = [{ release: 'Soul.Mate.2005.S01E70.480p.WEB-DL.x264-AAA', size: GB }, { release: 'Soul.Mate.2006.S01E69.480p.WEB-DL.x264-AAA', size: GB },
    { release: 'Soul.Mate.2026.03.14.720p.WEB.h264-AAA', size: GB }, { release: BLOOM, size: 6856375234 }];
  await twoIndexers(answer(ours, 'nc'), answer([], 'ds'));
  assert.ok((await listed(soulMate)).includes(BLOOM), 'the 2005 show tagged 2005 or 2006, or a release by air date: the pack stays');
});
