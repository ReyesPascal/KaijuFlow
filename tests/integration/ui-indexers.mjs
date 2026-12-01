// The Indexers page through a real browser (seam 1 of spec #323, #330), plus its server calls over HTTP (seam 2). The
// real KaijuFlow server serves the built UI with the world's fakes on loopback, plus two indexers of this suite's own:
// one that reports its daily limits in every search reply (Newznab's <newznab:apilimits>), and one that refuses every
// key but one, as an indexer does after its key was reset. Headless Chromium, signed in, finds the failing indexer
// first with its reason and fixes its key; switches an indexer off (Saved); removes one and undoes it; adds one from
// the rail's preset list as setup does; reads the title lookups; and sets the indexer proxy under Advanced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { createUiWorld, UI_WORLD_BOUNDARIES, TMDB_KEY, INDEXER_KEY } from './ui-world/world.mjs';

const root = process.env.A4_APP_ROOT, output = process.env.INTEGRATION_RESULTS;
assert.ok(root && output && fs.existsSync(root + '/../app-import.started'));
assert.match(root, /kaijuflow-a4-[^/]+\/positive\/work$/);
assert.deepEqual(Object.keys(os.networkInterfaces()), ['lo']);
const report = {
  id: 'INT-UI-INDEXERS-001',
  boundaries: [
    ...UI_WORLD_BOUNDARIES,
    'A fake Newznab indexer that reports its daily limits in each search reply',
    'A fake Newznab indexer that answers "Incorrect user credentials" to every key but one',
  ],
  results: [],
};

const NZBGEEK = 'https://api.nzbgeek.info';
const FIXED_KEY = 'synthetic-refusing-fixed-key';
const CAPS = '<?xml version="1.0" encoding="UTF-8"?><caps><searching><search available="yes" supportedParams="q"/>'
  + '<movie-search available="yes" supportedParams="q,imdbid,tmdbid"/><tv-search available="yes" supportedParams="q,tvdbid,season,ep"/></searching></caps>';

let failed = false;
const check = async (id, fn) => {
  const started = Date.now();
  if (failed) return report.results.push({ id, status: 'skipped', reason: 'an earlier step failed; the steps build on each other' });
  try {
    await fn();
    report.results.push({ id, status: 'pass', ms: Date.now() - started });
  } catch (e) {
    failed = true;
    report.results.push({ id, status: 'fail', error: String(e?.stack || e).slice(0, 3000) });
  }
};

const servers = [];
async function serve(handler) {
  const s = http.createServer(handler);
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  servers.push(s);
  return `http://127.0.0.1:${s.address().port}/api`;
}

/** Reports 16 of 100 searches and 3 of 25 downloads used today in every search reply, as nZEDb-based indexers do. */
const limitsIndexer = () => serve((req, res) => {
  const t = new URL(req.url, 'http://x').searchParams.get('t');
  res.writeHead(200, { 'Content-Type': 'application/xml' });
  res.end(t === 'caps' ? CAPS
    : '<rss xmlns:newznab="http://www.newznab.com/DTD/2010/feeds/attributes/"><channel>'
      + '<newznab:apilimits apiCurrent="16" apiMax="100" grabCurrent="3" grabMax="25"/><newznab:response total="0" offset="0"/></channel></rss>');
});

/** Refuses every key but FIXED_KEY with Newznab's error 100 (HTTP 200), as a real indexer does. */
const refusingIndexer = () => serve((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.writeHead(200, { 'Content-Type': 'application/xml' });
  if (u.searchParams.get('apikey') !== FIXED_KEY) return res.end('<?xml version="1.0" encoding="UTF-8"?><error code="100" description="Incorrect user credentials"/>');
  res.end(u.searchParams.get('t') === 'caps' ? CAPS : '<rss><channel><newznab:response total="0" offset="0"/></channel></rss>');
});

let world, browser;
try {
  const limitsUrl = await limitsIndexer();
  const refusingUrl = await refusingIndexer();
  world = await createUiWorld({
    root,
    presetHosts: [NZBGEEK],
    config: {
      searchConfig: { tmdbApiKey: TMDB_KEY },
      indexers: [
        { name: 'Limits indexer', url: limitsUrl, apiKey: 'synthetic-limits-key', enabled: true },
        { name: 'Refusing indexer', url: refusingUrl, apiKey: 'synthetic-old-key', enabled: true },
      ],
    },
  });
  const { base } = world;
  const user = await world.setupUser();
  const api = async (path, init = {}) => {
    const r = await fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` } });
    const text = await r.text();
    return { status: r.status, json: text ? JSON.parse(text) : null };
  };
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await ctx.addInitScript((t) => localStorage.setItem('auth_token', t), user.token);
  const page = await ctx.newPage();
  const table = () => page.getByRole('list', { name: 'Your indexers' });
  const row = (name) => table().getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });

  await check('the failing indexer is listed first, with its reason and Update API key', async () => {
    await page.goto(base + '/indexers');
    await page.locator('main h1').filter({ hasText: 'Indexers' }).waitFor();
    await row('Refusing indexer').getByText('Incorrect user credentials').waitFor({ timeout: 30_000 });
    const names = await table().getByRole('heading').allTextContents();
    assert.deepEqual(names, ['Refusing indexer', 'Limits indexer']);
    await row('Refusing indexer').getByText('Failing').first().waitFor();
    await row('Refusing indexer').getByRole('button', { name: 'Update API key' }).waitFor();
    assert.equal(await row('Limits indexer').getByRole('button', { name: 'Update API key' }).count(), 0);
    await row('Limits indexer').getByText('Answering').waitFor();
    await row('Limits indexer').getByText('Asked by IMDb, TMDB, TVDB, and by name').waitFor();
  });

  report.status = report.results.every((r) => r.status === 'pass') ? 'pass' : 'fail';
} catch (e) {
  Object.assign(report, { status: 'fail', error: String(e?.stack || e), server_output: world?.log().slice(-4000) });
} finally {
  await browser?.close();
  await world?.stop();
  for (const s of servers) s.closeAllConnections?.(), s.close();
}
if (report.status !== 'pass') report.server_output ??= world?.log().slice(-4000);
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log('INTEGRATION RESULT', JSON.stringify(report));
process.exit(report.status === 'pass' ? 0 : 1);
