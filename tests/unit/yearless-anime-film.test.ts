// #345 (Casebook film-posted-yearless-as-anime): a film posted with no year in its name, no IMDb id and in TV > Anime
// (5070) is found. Built from the failure's own evidence: DrunkenSlug's recorded answer to the yearless search the Clue
// search-missed-yearless-release asked (tools/brain/fixtures/2026-12-01-yearless/live-answers/heavens-drunkenslug.xml:
// the 15 hits of the film, every one in 5070 with no year and no IMDb id, and 10 episodes of the show of the same name).
// Run: npm run test:unit
import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import { configData } from '../../src/config/index.ts';
import { indexManagerSearch, type SearchContext } from '../../src/addon/searchOrchestrator.ts';
import { captureLogs } from './capture-logs.ts';

const RECORDED = fs.readFileSync(new URL('../../tools/brain/fixtures/2026-12-01-yearless/live-answers/heavens-drunkenslug.xml', import.meta.url), 'utf8');
const ITEMS = [...RECORDED.matchAll(/<item>[\s\S]*?<\/item>/g)].map(m => m[0]);
const nameOf = (item: string) => /<title>([^<]*)<\/title>/.exec(item)![1].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const catOf = (item: string) => /name="category" value="(\d+)"/.exec(item)![1];
const FILM = ITEMS.map(nameOf).filter(n => n.includes('Battle of the Two Emperors'));

const words = (s: string): string[] => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];
const rss = (items: string[]) => RECORDED.replace(/<newznab:response[^>]*\/>/, `<newznab:response offset="0" total="${items.length}"/>`)
  .replace(/<item>[\s\S]*<\/item>/, items.join('\n'));
const ERROR = `<?xml version="1.0"?><error code="201" description="Incorrect parameter"/>`;

/** DrunkenSlug as its recorded answer shows it: a name search keeps the hits whose name holds every word of `q`, in the
 *  categories `cat` asks (a parent category, 2000 or 5000, holds its own); an IMDb search finds none (no hit has an
 *  IMDb id). With `everything`, every name search gets every recorded hit, so only KaijuFlow's own name filters choose. */
function drunkenSlug(asked: string[], everything = false) {
  return http.createServer((req, res) => {
    const p = new URL(req.url ?? '', 'http://x').searchParams;
    const t = p.get('t') ?? '';
    if (t === 'caps') { res.writeHead(200, { 'Content-Type': 'application/xml' }); res.end(ERROR); return; }
    asked.push(`${t} ${[...p].filter(([k]) => k !== 'apikey' && k !== 't' && k !== 'extended').map(([k, v]) => `${k}=${v}`).sort().join('&')}`);
    let hits: string[] = [];
    if (t === 'search' && everything) hits = ITEMS;
    else if (t === 'search') {
      const q = words(p.get('q') ?? '');
      const cats = (p.get('cat') ?? '').split(',').filter(Boolean);
      hits = ITEMS.filter(i => q.every(w => words(nameOf(i)).includes(w))
        && (cats.length === 0 || cats.some(c => c === catOf(i) || (c.endsWith('000') && c[0] === catOf(i)[0]))));
    }
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.end(rss(hits));
  });
}

const servers: http.Server[] = [];
async function listen(server: http.Server): Promise<string> {
  servers.push(server);
  await new Promise<void>(r => server.listen(0, '127.0.0.1', () => r()));
  return `http://127.0.0.1:${(server.address() as { port: number }).port}/api`;
}
after(() => servers.forEach(s => s.close()));

async function quiet<T>(fn: () => Promise<T>): Promise<T> {
  let out: T | undefined;
  await captureLogs(async () => { out = await fn(); });
  return out as T;
}

const saved = { indexManager: configData.indexManager, indexers: configData.indexers, searchConfig: configData.searchConfig, devDiagnostics: configData.devDiagnostics };
after(() => Object.assign(configData, saved));
beforeEach(() => {
  configData.indexManager = 'newznab';
  configData.searchConfig = { includeSeasonPacks: false, includeMultiSeasonPacks: false, aliasTitleFallback: false };
  configData.devDiagnostics = false;
});

// The title as the play's search had it (evidence/02-..., kaijuflow-test.log): TMDB's name, Cinemeta's as the other.
const HEAVENS: SearchContext = {
  type: 'movie', imdbId: 'tt51165610', title: 'Battle Through the Heavens: The Battle of Two Emperors', year: '2026',
  country: 'China', isAnime: false, additionalTitles: ['Battle Through the Heavens Movie Duel of the Two Dou Emperors'],
};

test('#345: the film posted with no year, no IMDb id and in TV > Anime is found by the movie search', async () => {
  const asked: string[] = [];
  const url = await listen(drunkenSlug(asked));
  configData.indexers = [{ name: 'DrunkenSlug', url, apiKey: 'k', enabled: true, caps: { movieSearchParams: ['q', 'imdbid'], tvSearchParams: ['q'] } }];

  const results = await quiet(() => indexManagerSearch(HEAVENS));

  const found = results.map(r => r.title);
  assert.ok(found.some(n => FILM.includes(n)), `no release of the film was listed; asked: ${asked.join(' | ')}; listed: ${found.join(' | ') || 'none'}`);
  assert.deepEqual(found.filter(n => !FILM.includes(n)), [], 'no episode of the show is listed for the film');
});

test('#345: the film\'s yearless anime-style names are kept by the name filters when the indexer returns them', async () => {
  const asked: string[] = [];
  const url = await listen(drunkenSlug(asked, true));
  configData.indexers = [{ name: 'DrunkenSlug', url, apiKey: 'k', enabled: true, caps: { movieSearchParams: ['q', 'imdbid'], tvSearchParams: ['q'] } }];

  const results = await quiet(() => indexManagerSearch(HEAVENS));

  const found = results.map(r => r.title);
  assert.ok(found.some(n => FILM.includes(n)), `the indexer returned all ${FILM.length} releases of the film and the filters kept none; listed: ${found.join(' | ') || 'none'}`);
  assert.deepEqual(found.filter(n => !FILM.includes(n)), [], 'no episode of the show is listed for the film');
});
