// PROTOTYPE, throwaway. Screenshots + axe for one or more directions.
// Needs the dev server: npm run dev (port 5199). Usage: node scripts/shoot.mjs A [B ...]
// Writes .shots/<X>/<screen>-<state>-<theme>-<width>.png and .shots/<X>/axe.json
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs';

const dirs = process.argv.slice(2).length ? process.argv.slice(2) : ['A', 'B', 'C', 'D', 'E'];
const base = 'http://localhost:5199/';
const cases = [];
for (const s of ['status', 'indexers', 'connect', 'play'])
  for (const theme of ['light', 'dark'])
    for (const w of s === 'play' ? [1440] : [1440, 390]) cases.push({ s, state: 'normal', theme, w });
for (const s of ['status', 'indexers', 'connect'])
  for (const state of ['empty', 'error', 'loading']) cases.push({ s, state, theme: 'light', w: 1440 });

const browser = await chromium.launch();
for (const d of dirs) {
  fs.mkdirSync(`.shots/${d}`, { recursive: true });
  const axe = {};
  for (const c of cases) {
    const ctx = await browser.newContext({ viewport: { width: c.w, height: c.w > 600 ? 900 : 844 } });
    const page = await ctx.newPage();
    await page.goto(`${base}?d=${d}&s=${c.s}&state=${c.state}&theme=${c.theme}`);
    await page.waitForTimeout(400);
    await page.addStyleTag({ content: '[aria-label="Prototype switcher (not part of the design)"]{display:none!important}' });
    const name = `${c.s}-${c.state}-${c.theme}-${c.w}`;
    await page.screenshot({ path: `.shots/${d}/${name}.png`, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (c.state === 'normal' || c.w === 1440) {
      const r = await new AxeBuilder({ page }).exclude('[role=toolbar]').analyze();
      axe[name] = { overflowX: overflow, violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, sample: v.nodes[0]?.target })) };
    }
    await ctx.close();
  }
  fs.writeFileSync(`.shots/${d}/axe.json`, JSON.stringify(axe, null, 2));
  const n = Object.values(axe).reduce((a, x) => a + x.violations.length, 0);
  const ox = Object.entries(axe).filter(([, x]) => x.overflowX).map(([k]) => k);
  console.log(`${d}: ${cases.length} shots, ${n} axe violation types summed over pages${ox.length ? `, horizontal overflow on ${ox.join(', ')}` : ''}`);
}
await browser.close();
