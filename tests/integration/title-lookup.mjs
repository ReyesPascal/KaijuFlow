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

/** What one stream list asked, and how long it took (ms). */
async function timed(w, type, id) {
  const at = Date.now();
  const seen = await asked(w, type, id);
  return { ...seen, ms: Date.now() - at };
}

/** The title lookup's fixed limit per source (spec #369): 2 s. A list waits no longer than it, plus the search's own time. */
const LIMIT_MS = 2000, SEARCH_MS = 800;

const scenarios = [
  {
    // #378: the seam every later ticket of spec #369 tests through. KaijuFlow is unchanged: it downloads the lists
    // at startup, names the episode from Cinemeta and the film from TMDB; AniList is first asked when the title lookup
    // asks it (#385).
    name: 'the stream lists of an anime episode and a foreign film are asked by the names the fakes hold',
    run: async w => withTmdb(w, async () => {
      assert.deepEqual([...w.animeLists.asked].sort(), [...LIST_DOWNLOADS].sort(), 'every offline list came from the fake lists');
      // Frieren S01E05: Cinemeta names it. (The lists hold its Kitsu title, "Sousou no Frieren", but KaijuFlow does not
      // find it there: Fribb's real list keeps IMDb ids in a list now, which animeDatabase.ts does not index.)
      const anime = await asked(w, 'series', 'tt22248376:1:5');
      assert.deepEqual(anime.names, ['Frieren Beyond Journeys End S01E05', 'Frieren Beyond Journeys End S01', 'Frieren Beyond Journeys End E05'],
        'the anime episode asked by Cinemeta\'s name');
      // Parasite (Korean film): TMDB names it.
      const film = await asked(w, 'movie', 'tt6751668');
      assert.ok(film.tmdb.includes('GET /3/find/tt6751668?external_source=imdb_id'), JSON.stringify(film.tmdb));
      assert.ok(film.tmdb.includes('GET /3/movie/496243?append_to_response=release_dates%2Calternative_titles'), JSON.stringify(film.tmdb));
      assert.deepEqual(film.names, ['Parasite 2019', 'Parasite'], 'the film asked by TMDB\'s name and year');
      return { anime, film };
    }),
  },
  {
    // #382: TMDB held past its 2 s does not hold the list; its late answer is kept and used by the next request at once.
    name: 'a source held past its 2 s leaves its facts out, and the next request uses its late answer at once',
    run: async w => withTmdb(w, async () => {
      w.tmdb.source.hold(4000);
      let held;
      try { held = await timed(w, 'movie', 'tt0457430'); } finally { w.tmdb.source.hold(0); }
      assert.ok(held.ms < LIMIT_MS + SEARCH_MS, `the list took ${held.ms} ms with TMDB held 4 s`);
      assert.deepEqual(held.names, ["Pan's Labyrinth 2007", "Pan's Labyrinth"], 'asked by Cinemeta\'s name and year, TMDB\'s left out');
      await w.tmdb.source.answered();
      const next = await timed(w, 'movie', 'tt0457430');
      assert.ok(next.ms < SEARCH_MS, `the next list took ${next.ms} ms`);
      assert.deepEqual(next.tmdb, [], 'TMDB is not asked again: its late answer was kept');
      assert.deepEqual(next.names, ["Pan's Labyrinth 2006", "Pan's Labyrinth"], 'asked by TMDB\'s year');
      return { held, next };
    }),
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
