// Title lookup suite (spec #369): the stream list for a title in the play-time world (parity/play-time-world.mjs),
// with Cinemeta, TMDB, AniList and the offline anime lists faked on loopback from replies captured for the 15 proof
// titles.
// The one seam the spec's tickets test the title lookup through (#378 sets it up).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { createPlayTimeWorld, PLAY_TIME_BOUNDARIES } from './parity/play-time-world.mjs';
const root = process.env.A4_APP_ROOT, output = process.env.INTEGRATION_RESULTS;
assert.ok(root && output && fs.existsSync(root + '/../app-import.started'));
assert.match(root, /kaijuflow-a4-[^/]+\/positive\/work$/);
assert.deepEqual(Object.keys(os.networkInterfaces()), ['lo']);
const report = { id: 'INT-TITLE-LOOKUP-001', backend: 'altmount', boundaries: PLAY_TIME_BOUNDARIES };
const servers = [];
const listen = async handler => { const s = http.createServer(handler); await new Promise(r => s.listen(0, '127.0.0.1', r)); servers.push(s); return 'http://127.0.0.1:' + s.address().port; };

/** Run `fn` with the TMDB key set, as the owner's setup has it. */
async function withTmdb(w, fn) {
  const saved = w.configData.searchConfig;
  w.configData.searchConfig = { ...saved, tmdbApiKey: w.tmdb.key };
  try { return await fn(); } finally { w.configData.searchConfig = saved; }
}

/** Run `fn` with the TVDB key set, as the owner's setup has it. */
async function withTvdb(w, fn) {
  const saved = w.configData.searchConfig;
  w.configData.searchConfig = { ...saved, tvdbApiKey: w.tvdb.key };
  try { return await fn(); } finally { w.configData.searchConfig = saved; }
}

const LIST_DOWNLOADS = [
  'https://raw.githubusercontent.com/Fribb/anime-lists/master/anime-list-full.json',
  'https://api.github.com/repos/manami-project/anime-offline-database/releases/latest',
  'https://github.com/manami-project/anime-offline-database/releases/download/2026-27/anime-offline-database-minified.json',
  'https://raw.githubusercontent.com/TheBeastLT/stremio-kitsu-anime/master/static/data/imdb_mapping.json',
  'https://raw.githubusercontent.com/rensetsu/db.trakt.extended-anitrakt/main/json/output/movies_ex.json',
  'https://raw.githubusercontent.com/rensetsu/db.trakt.extended-anitrakt/main/json/output/tv_ex.json',
  'https://raw.githubusercontent.com/Anime-Lists/anime-lists/master/anime-list-master.xml',
];

/** What one stream list asked: the indexer's name searches and the fake TMDB's requests. */
async function asked(w, type, id) {
  const names = w.indexer.names.length, tmdb = w.tmdb.asked.length;
  await w.list(type, id);
  return { names: w.indexer.names.slice(names).map(n => n.q), tmdb: w.tmdb.asked.slice(tmdb) };
}

const scenarios = [
  {
    // #378: the seam every later ticket of spec #369 tests through. KaijuFlow is unchanged: it downloads the lists
    // at startup, names the episode from Cinemeta and the film from TMDB; AniList is first asked when the title lookup
    // asks it (#385).
    name: 'the stream lists of an anime episode and a foreign film are asked by the names the fakes hold',
    run: async w => withTmdb(w, async () => {
      assert.deepEqual([...w.animeLists.asked].sort(), [...LIST_DOWNLOADS].sort(), 'every offline list came from the fake lists');
      // Frieren S01E05: the lists' Kitsu title, "Sousou no Frieren", names it, Cinemeta's name after it (#398).
      const anime = await asked(w, 'series', 'tt22248376:1:5');
      assert.deepEqual(anime.names, ['Sousou no Frieren S01E05', 'Frieren Beyond Journeys End S01E05', 'Sousou no Frieren S01', 'Sousou no Frieren E05',
        'Frieren Beyond Journeys End S01E05', 'Frieren Beyond Journeys End S01', 'Frieren Beyond Journeys End E05'],
        'the anime episode asked by its Kitsu title, then Cinemeta\'s name');
      // Parasite (Korean film): TMDB names it.
      const film = await asked(w, 'movie', 'tt6751668');
      assert.ok(film.tmdb.includes('GET /3/find/tt6751668?external_source=imdb_id'), JSON.stringify(film.tmdb));
      assert.ok(film.tmdb.includes('GET /3/movie/496243?append_to_response=release_dates%2Calternative_titles'), JSON.stringify(film.tmdb));
      assert.deepEqual(film.names, ['Parasite 2019', 'Parasite'], 'the film asked by TMDB\'s name and year');
      return { anime, film };
    }),
  },
  {
    // #398: Fribb's list keeps an entry's IMDb ids in a list and its TVDB id as tvdb_id now. An anime asked by its IMDb
    // or TVDB id is found there (its Kitsu title names it), and a kitsu: request, which takes the IMDb id from Fribb, no
    // longer crashes.
    name: 'an anime asked by its IMDb id, its Kitsu id or its TVDB id is found in Fribb\'s list',
    run: async w => {
      const byImdb = await asked(w, 'series', 'tt22248376:1:3');
      assert.equal(byImdb.names[0], 'Sousou no Frieren S01E03', 'asked first by the Kitsu title Fribb\'s entry leads to');
      const byKitsu = await asked(w, 'series', 'kitsu:46474:5');
      assert.ok(byKitsu.names.some(n => n.startsWith('Sousou no Frieren')), JSON.stringify(byKitsu.names));
      // By its TVDB id: TVDB names it (its English title), Fribb's entry leads to the Kitsu title.
      const tvdbAsked = w.tvdb.asked.length;
      const byTvdb = await withTvdb(w, () => asked(w, 'series', 'tvdb:424536:1:4'));
      assert.ok(w.tvdb.asked.slice(tvdbAsked).includes('GET /v4/series/424536/extended'), JSON.stringify(w.tvdb.asked.slice(tvdbAsked)));
      assert.equal(byTvdb.names[0], 'Sousou no Frieren S01E04', JSON.stringify(byTvdb.names));
      return { byImdb, byKitsu, byTvdb };
    },
  },
];

try {
  const w = await createPlayTimeWorld({ root, listen });
  const results = [];
  for (const s of scenarios) {
    try { results.push({ name: s.name, status: 'pass', seen: await s.run(w) }); } catch (e) { results.push({ name: s.name, status: 'fail', error: String(e?.stack || e) }); }
  }
  Object.assign(report, { status: results.every(r => r.status === 'pass') ? 'pass' : 'fail', results });
} catch (e) { Object.assign(report, { status: 'fail', error: String(e?.stack || e) }); }
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log('INTEGRATION RESULT', JSON.stringify(report));
for (const s of servers) s.closeAllConnections();
process.exit(report.status === 'pass' ? 0 : 1);
