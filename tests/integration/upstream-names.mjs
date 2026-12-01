// The upstream names are gone (seam 2 of spec #323, #340). Through the real server over HTTP (ui-world/world.mjs):
//  - an old config's `ultimateFallback` group loads under its new key, `play`, on /api/config and on disk, once;
//  - an old env name (`ULTIMATE_FALLBACK_*`) still works, and the log says its new name (`PLAY_*`);
//  - the stream list's Play entry and the entries of a series share the binge group `kaijuflow`;
//  - the addon manifest is KaijuFlow's, with none of Usenet Ultimate's name.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { createUiWorld, UI_WORLD_BOUNDARIES } from './ui-world/world.mjs';

const root = process.env.A4_APP_ROOT, output = process.env.INTEGRATION_RESULTS;
assert.ok(root && output && fs.existsSync(root + '/../app-import.started'));
assert.match(root, /kaijuflow-a4-[^/]+\/positive\/work$/);
assert.deepEqual(Object.keys(os.networkInterfaces()), ['lo']);
const report = { id: 'INT-UPSTREAM-NAMES-001', boundaries: ['A Newznab indexer on loopback that finds one release', ...UI_WORLD_BOUNDARIES], results: [] };

const servers = [];
const listen = async (handler) => {
  const s = http.createServer(handler);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  servers.push(s);
  return 'http://127.0.0.1:' + s.address().port;
};
const configFile = root + '/config/config.json';
const diskConfig = () => JSON.parse(fs.readFileSync(configFile, 'utf8'));
const step = async (id, fn) => { await fn(); report.results.push({ id, status: 'pass' }); };
const UPSTREAM = /ultimate|usenetultimate|crown|discord|ko-?fi|dsmart33/i;

const MOVIE = 'Neon.Horizon.2025.1080p.WEB-DL.x264-GALAXY';
const EPISODE = 'Night.Harbour.S01E02.1080p.WEB-DL.x264-GALAXY';

try {
  const indexer = await listen((req, res) => {
    const t = new URL(req.url, 'http://127.0.0.1').searchParams.get('t');
    const items = t === 'movie' ? [MOVIE] : t === 'tvsearch' ? [EPISODE] : [];
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.end('<rss xmlns:newznab="http://www.newznab.com/DTD/2010/feeds/attributes/"><channel>'
      + `<newznab:response total="${items.length}" offset="0"/>`
      + items.map((title) => `<item><title>${title}</title><link>http://127.0.0.1:1/r.nzb</link><pubDate>Sat, 07 Nov 2026 00:00:00 GMT</pubDate>`
        + `<newznab:attr name="size" value="${2 * 1024 ** 3}"/><newznab:attr name="category" value="${t === 'movie' ? 2040 : 5040}"/></item>`).join('')
      + '</channel></rss>');
  });
  const world = await createUiWorld({
    root,
    // An old config: the Head start off (the owner's choice, after #206's one-time move) and an indexer kept out of the Play-time check.
    config: {
      headStartMigrated: true,
      ultimateFallback: { whenToResolve: 'on-tile-selection', healthCheckIndexers: { 'Old indexer': false } },
      autoPlay: { enabled: true, method: 'firstFile' },
      indexers: [{ name: 'Old indexer', url: indexer + '/api', apiKey: 'synthetic-indexer-key', enabled: true,
        caps: { version: 2, movieSearchParams: ['q', 'imdbid'], tvSearchParams: ['q', 'imdbid', 'season', 'ep'] } }],
    },
    // An old env name for the Sources checked at once.
    env: { ULTIMATE_FALLBACK_CANDIDATE_COUNT: '5' },
  });
  try {
    const user = await world.setupUser();
    const api = async (path, init = {}) => {
      const r = await fetch(world.base + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` } });
      return { status: r.status, json: await r.json().catch(() => null) };
    };

    await step('an old config\'s ultimateFallback group loads under its new key, play, with its settings', async () => {
      const c = (await api('/api/config')).json;
      assert.deepEqual(c.play, { whenToResolve: 'on-tile-selection' }, 'the page shows the Head start only (the reduced shape)');
      assert.equal('ultimateFallback' in c, false, 'the old key in the config the UI reads');
      const d = diskConfig();
      assert.deepEqual(d.play, { whenToResolve: 'on-tile-selection', healthCheckIndexers: { 'Old indexer': false } });
      assert.equal('ultimateFallback' in d, false, 'the old key on disk');
      assert.match(world.log(), /Renamed the config key ultimateFallback to play/);
    });

    await step('a save of the Head start goes to the new key', async () => {
      const r = await api('/api/settings', { method: 'PUT', body: JSON.stringify({ play: { whenToResolve: 'on-results' } }) });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(diskConfig().play.whenToResolve, 'on-results');
      assert.deepEqual(diskConfig().play.healthCheckIndexers, { 'Old indexer': false }, 'the rest of the group is kept');
      assert.equal((await api('/api/config')).json.play.whenToResolve, 'on-results');
    });

    await step('an old env name still works, and the log says its new name', async () => {
      assert.equal((await api('/api/config')).json.headStartDownloads, 5, 'the Sources checked at once, from ULTIMATE_FALLBACK_CANDIDATE_COUNT');
      assert.match(world.log(), /ULTIMATE_FALLBACK_CANDIDATE_COUNT is an old name: rename it PLAY_CANDIDATE_COUNT/);
    });

    await step('the addon manifest is KaijuFlow\'s, with none of Usenet Ultimate\'s name', async () => {
      const r = await fetch(`${world.base}/${user.manifestKey}/manifest.json`);
      assert.equal(r.status, 200);
      const m = await r.json();
      report.manifest = m;
      assert.equal(m.name, 'KaijuFlow');
      assert.equal(m.id, 'com.kaijuflow.addon');
      assert.doesNotMatch(JSON.stringify(m), UPSTREAM);
      assert.match(m.logo, /\/icon-512\.png$/, 'KaijuFlow\'s icon, not upstream\'s');
      const logo = await fetch(m.logo);
      assert.equal(logo.status, 200);
      assert.equal(logo.headers.get('content-type'), 'image/png');
    });

    await step('a series\' Play entry and its entries share the binge group kaijuflow', async () => {
      const r = await fetch(`${world.base}/${user.manifestKey}/stream/series/tt9000002:1:2.json`, { signal: AbortSignal.timeout(60_000) });
      assert.equal(r.status, 200);
      const { streams } = await r.json();
      report.streams = streams;
      assert.ok(streams.length >= 2, 'the Play entry above the episode: ' + JSON.stringify(streams));
      assert.equal(streams[0].name, 'KaijuFlow \u25B6\uFE0E Play', 'the Play entry, its ▶ drawn as text (U+FE0E)');
      for (const s of streams) assert.equal(s.behaviorHints?.bingeGroup, 'kaijuflow', `${s.name}: ${JSON.stringify(s.behaviorHints)}`);
      assert.doesNotMatch(JSON.stringify(streams), UPSTREAM);
    });
  } finally {
    await world.stop();
  }
  report.status = 'pass';
} catch (e) {
  Object.assign(report, { status: 'fail', error: String(e?.stack || e) });
} finally {
  servers.forEach((s) => { s.closeAllConnections?.(); s.close(); });
}
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log('INTEGRATION RESULT', JSON.stringify(report));
process.exit(report.status === 'pass' ? 0 : 1);
