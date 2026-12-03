// Setup's Try it is a showing with no Player (#391; GLOSSARY Try it, Pulse Hunt): in the play-time world
// (parity/play-time-world.mjs), through setup's own route (`POST /api/setup/try`, mounted as server.ts mounts it), Try it
// searches The Super Mario Bros. Movie (2023) on the fake indexer, hunts down the list the Player would get as a press of
// Pulse Hunt does, hands the first healthy Source to fake AltMount and waits for its video. Each scenario offers its own
// Sources for the title and asserts on Try it's answer, what reached fake AltMount and the Status page.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { createPlayTimeWorld, PLAY_TIME_BOUNDARIES } from './parity/play-time-world.mjs';

const root = process.env.A4_APP_ROOT, output = process.env.INTEGRATION_RESULTS;
assert.ok(root && output && fs.existsSync(root + '/../app-import.started'));
assert.match(root, /kaijuflow-a4-[^/]+\/positive\/work$/);
assert.deepEqual(Object.keys(os.networkInterfaces()), ['lo']);
const report = { id: 'INT-TRY-IT-001', backend: 'altmount', boundaries: [...PLAY_TIME_BOUNDARIES, 'Setup\'s Try it route, mounted as server.ts mounts it'] };
const servers = [];
const listen = async handler => { const s = http.createServer(handler); await new Promise(r => s.listen(0, '127.0.0.1', r)); servers.push(s); return 'http://127.0.0.1:' + s.address().port; };

/** Try it's title (GLOSSARY Try it, #391 answer 24). */
const MARIO = { imdbId: 'tt6718170', name: 'The Super Mario Bros. Movie', year: '2023' };
const GB = 1024 ** 3;
let scenarioNo = 0;

/**
 * Offer Try it's title on the fake indexer, in list order (same quality, sizes going down, so KaijuFlow's sort keeps
 * it). Each spec: { kind: 'healthy' | 'dead' (articles missing: fails its Health check) | 'rejected' (passes its check,
 * AltMount fails its import) }. Tags are the scenario's own, so no scenario meets another's dead or ready marks.
 */
function offerMario({ backend, indexer }, specs) {
  const n = ++scenarioNo;
  const items = specs.map((spec, i) => {
    const tag = `try${n}s${i + 1}`;
    const title = `The.Super.Mario.Bros.Movie.2023.2160p.WEB-DL.H265-TRY${n}S${i + 1}`;
    const media = Buffer.from(`KaijuFlow Try it bytes for ${tag}`);
    const link = spec.kind === 'dead' ? backend.addMovie(tag, title, media, { dead: true })
      : spec.kind === 'rejected' ? backend.addRejected(tag, title)
      : backend.addMovie(tag, title, media);
    return { tag, title, media, link, size: (40 - i) * GB };
  });
  indexer.offer(MARIO.imdbId, items);
  return items;
}

const scenarios = [
  {
    id: 'the top Source fails its check and the second plays: Try it says played, names the second Source and says one was skipped',
    async run(w) {
      const [top, second] = offerMario(w, [{ kind: 'dead' }, { kind: 'healthy' }]);
      const r = await w.tryIt();
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.ok, true, JSON.stringify(r.json));
      assert.equal(r.json.played?.title, second.title, JSON.stringify(r.json));
      assert.equal(r.json.played?.place, 2, JSON.stringify(r.json));
      assert.equal(r.json.skipped, 1, JSON.stringify(r.json));
      assert.match(r.json.message, /^KaijuFlow played The Super Mario Bros\. Movie \(2023\): video in \d+ s, from the 2nd Source; 1 was skipped\.$/, r.json.message);
      // A real video: the second Source was handed to AltMount; the top one never was.
      assert.ok(w.backend.submitsFor(second.tag) >= 1, 'the second Source was handed to AltMount');
      assert.equal(w.backend.submitsFor(top.tag), 0, 'the top Source failed its check: never handed to AltMount');
    },
  },
  {
    id: 'AltMount refuses the first healthy Source and the next plays: Try it says played',
    async run(w) {
      const [refused, next] = offerMario(w, [{ kind: 'rejected' }, { kind: 'healthy' }]);
      const r = await w.tryIt();
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.ok, true, JSON.stringify(r.json));
      assert.equal(r.json.played?.title, next.title, JSON.stringify(r.json));
      assert.match(r.json.message, /^KaijuFlow played The Super Mario Bros\. Movie \(2023\): video in \d+ s, from the 2nd Source; 1 was skipped\.$/, r.json.message);
      assert.ok(w.backend.submitsFor(refused.tag) >= 1, 'the first healthy Source was handed to AltMount, which refused it');
      assert.ok(w.backend.submitsFor(next.tag) >= 1, 'the next Source was handed to AltMount');
    },
  },
  {
    id: 'every Source failing fails, with Pulse Hunt\'s words',
    async run(w) {
      const [dead, refused] = offerMario(w, [{ kind: 'dead' }, { kind: 'rejected' }]);
      const r = await w.tryIt();
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.ok, false, JSON.stringify(r.json));
      assert.equal(r.json.played, undefined, JSON.stringify(r.json));
      // Pulse Hunt's words for a showing that found nothing to play: the reason the Status page gives it.
      const showing = (await w.load('status/plays')).recentPlays()[0];
      assert.equal(showing.result, 'failed', JSON.stringify(showing));
      assert.ok(showing.reason, JSON.stringify(showing));
      const reason = /[.!?]$/.test(showing.reason) ? showing.reason : `${showing.reason}.`;
      assert.equal(r.json.message, `Found 2 Sources, but KaijuFlow could not play The Super Mario Bros. Movie (2023): ${reason}`);
      assert.equal(w.backend.submitsFor(dead.tag), 0, 'the Source that failed its check was never handed to AltMount');
      assert.ok(w.backend.submitsFor(refused.tag) >= 1, 'the healthy one was handed to AltMount, which refused it');
    },
  },
];

try {
  const w = await createPlayTimeWorld({ root, listen });
  w.cinemeta.add(MARIO.imdbId, { name: MARIO.name, year: MARIO.year });
  w.tryIt = async () => {
    const res = await fetch(`${w.kaijuflow}/api/setup/try`, { method: 'POST' });
    return { status: res.status, json: await res.json() };
  };
  const results = [];
  for (const s of scenarios) {
    const started = Date.now();
    try {
      await s.run(w);
      results.push({ id: s.id, status: 'pass', ms: Date.now() - started });
    } catch (e) {
      results.push({ id: s.id, status: 'fail', error: String(e?.stack || e).slice(0, 3000) });
    }
  }
  Object.assign(report, { status: results.every(r => r.status === 'pass') ? 'pass' : 'fail', results });
} catch (e) { Object.assign(report, { status: 'fail', error: String(e?.stack || e) }); }
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log('INTEGRATION RESULT', JSON.stringify(report));
for (const s of servers) s.closeAllConnections();
process.exit(report.status === 'pass' ? 0 : 1);
