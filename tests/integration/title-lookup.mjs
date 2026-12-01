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

/** Run `fn` with the fake TVDB's key set (TVDB knows the shows a scenario adds and the 15 proof titles). */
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
    // #382: TVDB held past its 2 s does not hold the list; its late answer is kept, and the show's next episode is named
    // by it at once.
    name: 'a source held past its 2 s leaves its facts out, and the next request uses its late answer at once',
    run: async w => withTmdb(w, () => withTvdb(w, async () => {
      const show = 'tt0382101';
      w.cinemeta.addShow(show, { name: 'KaijuFlow Lookup Harbor', year: '2026', episodes: [1, 2].map(e => ({ season: 1, episode: e })) });
      w.tvdb.addShow(show, 'KaijuFlow Lookup Harbor Lights', [1, 2].map(e => ({ season: 1, episode: e, aired: `2026-01-0${e}` })));
      w.tvdb.source.hold(4000);
      let held;
      try { held = await timed(w, 'series', `${show}:1:1`); } finally { w.tvdb.source.hold(0); }
      assert.ok(held.ms < LIMIT_MS + SEARCH_MS, `the list took ${held.ms} ms with TVDB held 4 s`);
      assert.equal(held.names[0], 'KaijuFlow Lookup Harbor S01E01', 'asked by Cinemeta\'s name, TVDB\'s left out');
      await w.tvdb.source.answered();
      await new Promise(r => setTimeout(r, 500)); // TVDB's requests after its login, answered at once
      const next = await timed(w, 'series', `${show}:1:2`);
      assert.ok(next.ms < SEARCH_MS, `the next list took ${next.ms} ms`);
      assert.equal(next.names[0], 'KaijuFlow Lookup Harbor Lights S01E02', 'the next episode asked by TVDB\'s late name');
      return { held, next };
    })),
  },
  {
    // #382: each fact from the best source that answered. A film: TMDB before Cinemeta. A show: TVDB, then TMDB, then
    // Cinemeta. Cinemeta's names here are its own fake ones, so the name asked by says which source gave it.
    name: 'each fact comes from the best source that answered, for a show and for a film',
    run: async w => withTmdb(w, () => withTvdb(w, async () => {
      w.cinemeta.add('tt0211915', { name: 'KaijuFlow Cinemeta Amelie', year: '2002' });
      const film = await asked(w, 'movie', 'tt0211915');
      assert.equal(film.names[0], 'Amelie 2001', 'the film by TMDB\'s name and year');
      // Squid Game: TVDB (a name of its own here) before TMDB and Cinemeta.
      w.tvdb.addShow('tt10919420', 'KaijuFlow TVDB Squid Game', [{ season: 1, episode: 1, aired: '2021-09-17' }]);
      const tvdbShow = await asked(w, 'series', 'tt10919420:1:1');
      assert.equal(tvdbShow.names[0], 'KaijuFlow TVDB Squid Game S01E01', 'the show by TVDB\'s name');
      // Money Heist: TVDB does not know it, so TMDB's name before Cinemeta's.
      w.cinemeta.addShow('tt6468322', { name: 'KaijuFlow Cinemeta Heist', year: '2017', episodes: [1, 2].map(e => ({ season: 1, episode: e })) });
      // TVDB's capture knows Money Heist ("Money Heist", its English title): hidden here (#398).
      const unhide = w.tvdb.hide('tt6468322');
      let tmdbShow;
      try { tmdbShow = await asked(w, 'series', 'tt6468322:1:1'); } finally { unhide(); }
      assert.equal(tmdbShow.names[0], 'Money Heist S01E01', 'the show by TMDB\'s name, TVDB having none');
      return { film, tvdbShow, tmdbShow };
    })),
  },
  {
    // #382: each source down in turn; the list still comes, at once, from the others (Cinemeta the backstop with no key).
    name: 'with each source down in turn the list still comes, from the others',
    run: async w => withTmdb(w, () => withTvdb(w, async () => {
      const down = async (source, type, id) => {
        source.down();
        try { return await timed(w, type, id); } finally { source.up(); }
      };
      // Cinemeta down: Dragon Ball Super named by TMDB.
      // (TVDB's capture knows it too: hidden here, #398.)
      const unhide = w.tvdb.hide('tt4644488');
      let noCinemeta;
      try { noCinemeta = await down(w.cinemeta.source, 'series', 'tt4644488:1:1'); } finally { unhide(); }
      assert.equal(noCinemeta.names[0], 'Dragon Ball Super S01E01', 'named by TMDB with Cinemeta down');
      // TMDB down: a film named by Cinemeta.
      w.cinemeta.add('tt0382201', { name: 'KaijuFlow Lookup Lantern', year: '2026' });
      const noTmdb = await down(w.tmdb.source, 'movie', 'tt0382201');
      assert.equal(noTmdb.names[0], 'KaijuFlow Lookup Lantern 2026', 'named by Cinemeta with TMDB down');
      // TVDB down: a show it knows named by Cinemeta.
      w.cinemeta.addShow('tt0382202', { name: 'KaijuFlow Lookup Ferry', year: '2026', episodes: [1, 2].map(e => ({ season: 1, episode: e })) });
      w.tvdb.addShow('tt0382202', 'KaijuFlow Lookup Ferry Line', [{ season: 1, episode: 1, aired: '2026-01-01' }]);
      const noTvdb = await down(w.tvdb.source, 'series', 'tt0382202:1:1');
      assert.equal(noTvdb.names[0], 'KaijuFlow Lookup Ferry S01E01', 'named by Cinemeta with TVDB down');
      for (const [what, seen] of Object.entries({ noCinemeta, noTmdb, noTvdb })) {
        assert.ok(seen.ms < LIMIT_MS, `${what}: the list took ${seen.ms} ms`);
      }
      return { noCinemeta, noTmdb, noTvdb };
    })),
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
