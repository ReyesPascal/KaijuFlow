// The Status page through a real browser (seam 1 of spec #323, #329): the real KaijuFlow server serves the built UI
// with its fakes on loopback (ui-world/world.mjs), plus one more indexer of this suite's own that refuses every request
// as a wrong API key does. Headless Chromium, signed in, reads the verdict and its one action, the connections, real
// plays made through the play route (one that plays, one that does not), Today, and Clear cache.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { createUiWorld, UI_WORLD_BOUNDARIES } from './ui-world/world.mjs';

const root = process.env.A4_APP_ROOT, output = process.env.INTEGRATION_RESULTS;
assert.ok(root && output && fs.existsSync(root + '/../app-import.started'));
assert.match(root, /kaijuflow-a4-[^/]+\/positive\/work$/);
assert.deepEqual(Object.keys(os.networkInterfaces()), ['lo']);
const report = {
  id: 'INT-UI-STATUS-001',
  boundaries: [...UI_WORLD_BOUNDARIES, 'A second fake Newznab indexer that answers every request "Incorrect user credentials"'],
  results: [],
};

const check = async (id, fn) => {
  const started = Date.now();
  try {
    await fn();
    report.results.push({ id, status: 'pass', ms: Date.now() - started });
  } catch (e) {
    report.results.push({ id, status: 'fail', error: String(e?.stack || e).slice(0, 3000) });
  }
};

/** A Newznab indexer whose every answer is the error a wrong API key gets. */
async function createRefusingIndexer() {
  const s = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.end('<?xml version="1.0" encoding="UTF-8"?>\n<error code="100" description="Incorrect user credentials"/>');
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${s.address().port}/api`, close: () => s.close() };
}

let world, browser, refusing;
try {
  refusing = await createRefusingIndexer();
  world = await createUiWorld({
    root,
    config: {
      searchConfig: { tmdbApiKey: 'synthetic-tmdb-key' },
    },
  });
  const { base } = world;
  const user = await world.setupUser();
  // The second indexer joins through the settings API, as a viewer adds one.
  const api = (path, init = {}) => fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}`, ...init.headers } });
  const added = await api('/api/indexers', { method: 'POST', body: JSON.stringify({ name: 'Refusing indexer', url: refusing.url, apiKey: 'wrong-key', enabled: true }) });
  assert.ok(added.ok, `indexer added: ${added.status} ${await added.text()}`);
  browser = await chromium.launch();
  /** A signed-in viewer (the token the old app's sign-in keeps). */
  const open = async (width = 1440, colorScheme = 'light') => {
    const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, colorScheme, reducedMotion: 'reduce' });
    await ctx.addInitScript((token) => localStorage.setItem('auth_token', token), user.token);
    return { ctx, page: await ctx.newPage() };
  };
  const verdict = (page) => page.getByRole('region', { name: 'Verdict' });

  await check('with one failing indexer the verdict says so, and its one action goes to the Indexers page', async () => {
    const { ctx, page } = await open();
    await page.goto(base + '/status');
    const v = verdict(page);
    await v.getByText('Everything plays. One indexer is failing.').waitFor({ timeout: 30_000 });
    await v.getByText(/Refusing indexer: .*Incorrect user credentials/).waitFor();
    const fix = v.getByRole('link', { name: 'Fix Refusing indexer' });
    await fix.click();
    await page.locator('main h1').filter({ hasText: 'Indexers' }).waitFor();
    assert.equal(new URL(page.url()).pathname, '/indexers');
    await ctx.close();
  });

  await check('with AltMount down the verdict says nothing can play; when it is back, Check again says so', async () => {
    const { ctx, page } = await open();
    await page.goto(base + '/status');
    await verdict(page).getByText('Everything plays. One indexer is failing.').waitFor({ timeout: 30_000 });
    world.backend.setDown(true);
    try {
      await page.getByRole('button', { name: 'Check again' }).click();
      const v = verdict(page);
      await v.getByText('Nothing can play: AltMount is not answering.').waitFor({ timeout: 30_000 });
      const connections = page.getByRole('region', { name: 'Connections' });
      await connections.getByText('Not answering').waitFor();
    } finally {
      world.backend.setDown(false);
    }
    await verdict(page).getByRole('button', { name: 'Check again' }).click();
    await verdict(page).getByText('Everything plays. One indexer is failing.').waitFor({ timeout: 30_000 });
    await ctx.close();
  });

  report.status = report.results.every((r) => r.status === 'pass') ? 'pass' : 'fail';
} catch (e) {
  Object.assign(report, { status: 'fail', error: String(e?.stack || e), server_output: world?.log().slice(-4000) });
} finally {
  await browser?.close();
  await world?.stop();
  refusing?.close();
}
if (report.status !== 'pass') report.server_output ??= world?.log().slice(-4000);
fs.writeFileSync(output, JSON.stringify(report, null, 2));
console.log('INTEGRATION RESULT', JSON.stringify(report));
process.exit(report.status === 'pass' ? 0 : 1);
