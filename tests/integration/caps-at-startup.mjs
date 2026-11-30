// KaijuFlow at startup (#297, src/server.ts): each enabled Newznab indexer with no caps saved is asked `t=caps` before
// any search, and its caps are saved in config.json (the caps keeper's default keep), so the first search can ask it by
// every ID they list. The real server process runs on its own config; the indexer is fake.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
const root = process.env.A4_APP_ROOT, output = process.env.INTEGRATION_RESULTS;
assert.ok(root && output && fs.existsSync(root + '/../app-import.started'));
assert.match(root, /kaijuflow-a4-[^/]+\/positive\/work$/);
assert.deepEqual(Object.keys(os.networkInterfaces()), ['lo']);
const report = { id: 'INT-CAPS-AT-STARTUP-001', boundaries: ['The real server process (dist/server.js) on its own config.json', 'Fake Newznab indexer answering t=caps; nothing asks for a list'], results: [] };

const CAPS = `<?xml version="1.0" encoding="UTF-8"?><caps><searching><search available="yes" supportedParams="q"/>`
  + `<tv-search available="yes" supportedParams="q,tvdbid,imdbid,tmdbid,season,ep"/>`
  + `<movie-search available="yes" supportedParams="q,imdbid,tmdbid"/></searching></caps>`;
const asked = [];
const servers = [];
const listen = async handler => {
  const s = http.createServer(handler);
  await new Promise(r => s.listen(0, '127.0.0.1', r));
  servers.push(s);
  return s.address().port;
};
const until = async (what, ok, ms = 60_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 100))) if (ok()) return;
  throw new Error(`timed out waiting for ${what}`);
};
const configFile = root + '/config/config.json';
const saved = () => { try { return JSON.parse(fs.readFileSync(configFile, 'utf8')); } catch { return null; } };

let app;
let out = '';
try {
  const indexerPort = await listen((req, res) => {
    const t = new URL(req.url, 'http://x').searchParams.get('t');
    asked.push(t);
    res.writeHead(200, { 'Content-Type': 'text/xml;charset=UTF-8' });
    res.end(t === 'caps' ? CAPS : '<rss><channel></channel></rss>');
  });
  fs.writeFileSync(configFile, JSON.stringify({ indexManager: 'newznab', cacheEnabled: true, cacheTTL: 9000, indexers: [
    { name: 'Fake', url: `http://127.0.0.1:${indexerPort}/api`, apiKey: 'synthetic-indexer-key', enabled: true },
    { name: 'Off', url: `http://127.0.0.1:${indexerPort}/off/api`, apiKey: 'synthetic-indexer-key', enabled: false }] }, null, 2));
  const port = await listen(() => {}).then(p => { servers.pop().close(); return p; }); // a free port for the server

  app = spawn(process.execPath, [root + '/dist/server.js'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  app.stdout.on('data', d => { out += d; });
  app.stderr.on('data', d => { out += d; });

  await until('the caps saved in config.json', () => saved()?.indexers?.find(i => i.name === 'Fake')?.caps?.movieSearchParams);
  const caps = saved().indexers.find(i => i.name === 'Fake').caps;
  assert.deepEqual([caps.movieSearchParams, caps.tvSearchParams],
    [['q', 'imdbid', 'tmdbid'], ['q', 'tvdbid', 'imdbid', 'tmdbid', 'season', 'ep']]);
  assert.equal(saved().indexers.find(i => i.name === 'Off').caps, undefined, "a switched-off indexer's caps are not fetched");
  assert.deepEqual(asked, ['caps'], 'one caps request at startup, before any search');
  assert.match(out, /Caps of Fake fetched and kept/);
  report.results.push({ id: 'caps fetched and saved at startup', status: 'pass' });
  report.status = 'pass';
} catch (e) {
  Object.assign(report, { status: 'fail', error: String(e?.stack || e), server_output: out.slice(-4000) });
} finally {
  app?.kill('SIGKILL');
  servers.forEach(s => s.close());
}
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log('INTEGRATION RESULT', JSON.stringify(report));
process.exit(report.status === 'pass' ? 0 : 1);
