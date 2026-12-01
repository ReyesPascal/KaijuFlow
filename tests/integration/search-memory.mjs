// Search memory (GLOSSARY: Search memory; spec #369, #387): per show, the other name and the numbering that found the
// Source that played, kept on disk. The show's next episode always asks that way (one of the 3 name slots) and tries
// what it finds first; one miss forgets it. Tested through the one seam of spec #369, the stream list for a title in the
// play-time world (parity/play-time-world.mjs), and the Play entry pressed on it; every outside service faked on loopback.
// The last scenario restarts KaijuFlow with its stores kept, in a check's order (rule "KaijuFlow is tested in a check's
// order"): this file runs again as a new process (SEARCH_MEMORY_STAGE=restarted) on the same config folder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createPlayTimeWorld, PLAY_TIME_BOUNDARIES } from './parity/play-time-world.mjs';
import { assertBytes } from './parity/bytes.mjs';
const root = process.env.A4_APP_ROOT, output = process.env.INTEGRATION_RESULTS;
assert.ok(root && output && fs.existsSync(root + '/../app-import.started'));
assert.match(root, /kaijuflow-a4-[^/]+\/positive\/work$/);
assert.deepEqual(Object.keys(os.networkInterfaces()), ['lo']);
const stage = process.env.SEARCH_MEMORY_STAGE ?? 'first';
const report = { id: 'INT-SEARCH-MEMORY-001', backend: 'altmount', stage, boundaries: PLAY_TIME_BOUNDARIES };
const servers = [];
const listen = async handler => { const s = http.createServer(handler); await new Promise(r => s.listen(0, '127.0.0.1', r)); servers.push(s); return 'http://127.0.0.1:' + s.address().port; };

/** Run `fn` with the TMDB and TVDB keys set, as the owner's setup has them: Frieren's other names come from both. */
async function withKeys(w, fn) {
  const saved = w.configData.searchConfig;
  w.configData.searchConfig = { ...saved, tmdbApiKey: w.tmdb.key, tvdbApiKey: w.tvdb.key };
  try { return await fn(); } finally { w.configData.searchConfig = saved; }
}

/** Frieren (tt22248376): asked by its main name and its top 3 other names (#383); "Frieren of the Funeral" (TVDB's)
 *  ranks fourth, so it is never asked by unless Search memory holds it. */
const FRIEREN = 'tt22248376';
const MAIN = 'Sousou no Frieren', TOP3 = ['Frieren Beyond Journeys End', 'Frieren', 'Soso no Frieren'];
const FOURTH = 'Frieren of the Funeral';

const mediaFor = tag => Buffer.from(`KaijuFlow search memory bytes for ${tag}: 0123456789abcdefghijklmnopqrstuvwxyz`);
const GB = 1024 ** 3;
const pad = n => String(n).padStart(2, '0');

/** A playable Source of Frieren's episode named by `name` (the fake AltMount holds it, `dead`: its articles missing).
 *  Its size in GB sets its place in the list (the bigger first). */
function episodeSource(w, name, episode, tag, gb, { dead = false } = {}) {
  const title = `${name.replaceAll(' ', '.')}.S01E${pad(episode)}.1080p.WEB.H264-${tag}`;
  const media = mediaFor(tag);
  const link = w.backend.addSeries(tag, title, [{ season: 1, episode, media }], { dead });
  return { tag, title, media, link, size: gb * GB };
}

/** The names an episode's name queries asked by: each query without its SxxEyy or its number counted straight through. */
const namesAsked = queries => [...new Set(queries.map(q => q.replace(/ (S\d\dE\d\d|S\d\d|E\d\d|\d{2,4})$/, '')))];

/** Run fn with the dev switch on, its console lines caught: { result, lines, steps }. */
async function withSteps(w, fn) {
  const lines = [], saved = { log: console.log, dev: w.configData.devDiagnostics };
  console.log = (...a) => { lines.push(a.map(x => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); };
  w.configData.devDiagnostics = true;
  try {
    const result = await fn();
    await new Promise(r => setImmediate(r));
    return { result, lines, steps: lines.filter(l => l.includes('[KF-STEP] ')).map(l => JSON.parse(l.split('[KF-STEP] ')[1])) };
  } finally { console.log = saved.log; w.configData.devDiagnostics = saved.dev; }
}

/** Ask for Frieren's (or `show`'s) episode's list and press the Play entry on it. Returns what was asked by name, each search line's
 *  way with its kept results ([release, flow, proof]), the `played` lines' releases, and the player's answer. */
async function listAndPlay(w, episode, show = FRIEREN) {
  const names = w.indexer.names.length;
  const { result, steps } = await withSteps(w, async () => {
    const streams = await w.list('series', `${show}:1:${episode}`);
    if (!streams.length) return { status: 0, body: Buffer.alloc(0) }; // nothing listed: the caller's asserts say why
    const res = await fetch(streams[0].url, { signal: AbortSignal.timeout(30000) });
    return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
  });
  const ways = {};
  for (const s of steps.filter(s => s.step === 'search' && s.source === 'Parity')) {
    ways[s.way] = s.results.filter(r => r.flow !== 'dropped').map(r => [r.release, r.flow, r.proof ?? null]);
  }
  const queries = w.indexer.names.slice(names).map(n => n.q);
  return { queries, names: namesAsked(queries), ways, played: steps.filter(s => s.step === 'played').map(s => s.title), answer: result };
}

/** What one stream list asked by name (no play). */
async function listOnly(w, episode) {
  const names = w.indexer.names.length;
  await w.list('series', `${FRIEREN}:1:${episode}`);
  const queries = w.indexer.names.slice(names).map(n => n.q);
  return { queries, names: namesAsked(queries) };
}

/** Episode `episode` plays from the fourth-ranked name: its only Source is named by it, found by Frieren's IMDb id. */
async function playsFromFourth(w, episode, tag) {
  const fourth = episodeSource(w, FOURTH, episode, tag, 3);
  w.indexer.offer(FRIEREN, [fourth]);
  const seen = await listAndPlay(w, episode);
  assert.equal(seen.answer.status, 200, JSON.stringify(seen.played));
  assertBytes(seen.answer.body, fourth.media, `episode ${episode} plays its Source named "${FOURTH}"`);
  assert.ok(!seen.names.includes(FOURTH), `episode ${episode} is not asked by the fourth name yet: ${JSON.stringify(seen.names)}`);
  return seen;
}

const scenarios = [
  {
    // After an episode plays from a fourth-ranked name, the next episode asks by it (it takes one of the 3 slots) and
    // tries its find first, before a bigger Source by the main name listed above it. Found-by names Search memory.
    name: 'after an episode plays from a fourth-ranked name, the next episode asks by it and tries its find first',
    run: async w => withKeys(w, async () => {
      const first = await playsFromFourth(w, 11, 'KFSM11');
      const main = episodeSource(w, MAIN, 12, 'KFSM12M', 9);
      const remembered = episodeSource(w, FOURTH, 12, 'KFSM12F', 2);
      w.indexer.offer(FRIEREN, [main]);
      w.indexer.offerByName(`${FOURTH} S01E12`, [remembered]);
      const next = await listAndPlay(w, 12);
      assert.ok(next.queries.includes(`${FOURTH} S01E12`), `asked by the remembered name and numbering: ${JSON.stringify(next.queries)}`);
      assert.deepEqual([...next.names].sort(), [MAIN, ...TOP3.slice(0, 2), FOURTH].sort(),
        `the remembered name takes one of the 3 slots: ${JSON.stringify(next.names)}`);
      assert.deepEqual(next.ways[`memory:tvdb:season "${FOURTH}"`]?.map(([r, f]) => [r, f]), [[remembered.title, 'sure']],
        `found-by names Search memory, and its find is sure: ${JSON.stringify(next.ways)}`);
      assert.equal(next.answer.status, 200);
      assertBytes(next.answer.body, remembered.media, 'the Play entry tries the remembered way\'s find first');
      return { first, next };
    }),
  },
  {
    // One miss forgets it: the remembered way finds nothing, so the episode after is back to the normal order. And
    // when its Source fails for a play, the same.
    name: 'a miss forgets it, and the next episode is back to the normal order',
    run: async w => withKeys(w, async () => {
      // Search memory holds the fourth name (episode 12 played from it, the scenario before): episode 13's remembered
      // way finds nothing, the main name's Source plays.
      const main13 = episodeSource(w, MAIN, 13, 'KFSM13M', 9);
      w.indexer.offer(FRIEREN, [main13]);
      const missed = await listAndPlay(w, 13);
      assert.ok(missed.queries.includes(`${FOURTH} S01E13`), `asked by the remembered way: ${JSON.stringify(missed.queries)}`);
      assertBytes(missed.answer.body, main13.media, 'the main name\'s Source plays');
      const after = await listOnly(w, 14);
      assert.deepEqual([...after.names].sort(), [MAIN, ...TOP3].sort(), `nothing found that way: forgotten: ${JSON.stringify(after.names)}`);

      // Remembered again (episode 15 plays from it), then the Source its way finds for episode 16 fails.
      await playsFromFourth(w, 15, 'KFSM15');
      const main = episodeSource(w, MAIN, 16, 'KFSM16M', 9);
      const failing = episodeSource(w, FOURTH, 16, 'KFSM16F', 2, { dead: true });
      w.indexer.offer(FRIEREN, [main]);
      w.indexer.offerByName(`${FOURTH} S01E16`, [failing]);
      const failed = await listAndPlay(w, 16);
      assert.ok(failed.queries.includes(`${FOURTH} S01E16`), `asked by the remembered way: ${JSON.stringify(failed.queries)}`);
      assertBytes(failed.answer.body, main.media, 'the remembered way\'s Source failed, the main name\'s played');
      const afterFail = await listOnly(w, 17);
      assert.deepEqual([...afterFail.names].sort(), [MAIN, ...TOP3].sort(), `its Source failed: forgotten: ${JSON.stringify(afterFail.names)}`);
      return { missed, after, failed, afterFail };
    }),
  },
  {
    // Every show, not only anime: Money Heist (tt6468322, with TVDB) plays from a release named by a TVDB alias the
    // search does not ask by; its next episode is asked by that alias, and what it finds is sure by Search memory.
    name: 'a show that is not anime is asked the remembered way too, and what it finds is sure',
    run: async w => withKeys(w, async () => {
      // The searcher asks by a name without its accents ("Papirovy dum"); found-by names it as TVDB writes it.
      const show = 'tt6468322', alias = 'Papírový dům', query = 'Papirovy dum';
      const source = (episode, tag, gb) => {
        const title = `Papirovy.dum.S01E${pad(episode)}.1080p.WEB.H264-${tag}`, media = mediaFor(tag);
        return { tag, title, media, link: w.backend.addSeries(tag, title, [{ season: 1, episode, media }]), size: gb * GB };
      };
      const first = source(3, 'KFSMH3', 3);
      w.indexer.offer(show, [first]);
      const names = w.indexer.names.length;
      const { result: played } = await withSteps(w, async () => {
        const streams = await w.list('series', `${show}:1:3`);
        const res = await fetch(streams[0].url, { signal: AbortSignal.timeout(30000) });
        return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
      });
      assertBytes(played.body, first.media, 'episode 3 plays its Source named by the alias');
      assert.ok(!w.indexer.names.slice(names).some(n => n.q.startsWith(query)), 'not asked by the alias before it played');
      const next = source(4, 'KFSMH4', 2);
      w.indexer.offer(show, []);
      w.indexer.offerByName(`${query} S01E04`, [next]);
      const seen = await listAndPlay(w, 4, show);
      assert.ok(seen.queries.includes(`${query} S01E04`), `asked by the remembered alias: ${JSON.stringify(seen.queries)}`);
      assert.deepEqual(seen.ways[`memory:tvdb:season "${alias}"`], [[next.title, 'sure', 'search memory']], JSON.stringify(seen.ways));
      assertBytes(seen.answer.body, next.media, 'its find plays');
      return seen;
    }),
  },
  {
    // In a check's order: an episode plays from the fourth-ranked name, KaijuFlow is restarted with its stores kept
    // (a new process on the same config folder), then the next episode still asks by it.
    name: 'restarted with its stores kept, KaijuFlow still asks the next episode the remembered way',
    run: async w => withKeys(w, async () => {
      await playsFromFourth(w, 18, 'KFSM18');
      const restarted = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
        env: { ...process.env, SEARCH_MEMORY_STAGE: 'restarted', INTEGRATION_RESULTS: `${output}.restarted` }, encoding: 'utf8', timeout: 60000, maxBuffer: 256 * 1024 ** 2,
      });
      const line = (restarted.stdout ?? '').split('\n').find(l => l.startsWith('INTEGRATION RESULT '));
      assert.ok(line, `the restarted KaijuFlow answered (exit ${restarted.status}): ${(restarted.stderr ?? '').slice(-2000)}`);
      const seen = JSON.parse(line.slice('INTEGRATION RESULT '.length));
      assert.equal(seen.status, 'pass', JSON.stringify(seen));
      return seen;
    }),
  },
];

/** The restarted process's one scenario: the episode after the one played before the restart. */
const restartedScenarios = [
  {
    name: 'the next episode, after the restart, asks by the remembered name',
    run: async w => withKeys(w, async () => {
      const after = await listOnly(w, 19);
      assert.ok(after.queries.includes(`${FOURTH} S01E19`), `asked by the remembered way after the restart: ${JSON.stringify(after.queries)}`);
      return after;
    }),
  },
];

try {
  const w = await createPlayTimeWorld({ root, listen });
  const results = [];
  for (const s of stage === 'restarted' ? restartedScenarios : scenarios) {
    try { results.push({ name: s.name, status: 'pass', seen: await s.run(w) }); } catch (e) { results.push({ name: s.name, status: 'fail', error: String(e?.stack || e) }); }
  }
  Object.assign(report, { status: results.every(r => r.status === 'pass') ? 'pass' : 'fail', results });
} catch (e) { Object.assign(report, { status: 'fail', error: String(e?.stack || e) }); }
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log('INTEGRATION RESULT', JSON.stringify(report));
for (const s of servers) s.closeAllConnections();
process.exit(report.status === 'pass' ? 0 : 1);
