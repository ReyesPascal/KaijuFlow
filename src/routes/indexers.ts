/**
 * Indexer routes — /api/indexers/*
 *
 *   GET  /api/indexers     — the indexers as saved
 *   POST /api/indexers/add — add one after a passing test search (#327)
 * The Indexers page's own calls (table, switch, remove, update, proxy) are routes/indexerTable.ts.
 */

import { Router } from 'express';
import type { UsenetIndexer } from '../types.js';
import { userAgent } from '../userAgent.js';
import { runTestSearch } from '../parsers/indexerTestSearch.js';

/**
 * Ensure a Newznab URL ends with /api (the standard endpoint).
 * Users often paste just the base URL (e.g. https://indexer.example.com)
 * when they mean https://indexer.example.com/api.
 */
export function normalizeNewznabUrl(raw: string): string {
  if (!raw) return raw;
  const trimmed = raw.replace(/\/+$/, '');
  // Already ends with /api — nothing to do
  if (/\/api$/i.test(trimmed)) return trimmed;
  // Has a deeper path (e.g. /torznab/foo, /custom/v1) — leave it alone
  try {
    const { pathname } = new URL(trimmed);
    if (pathname !== '/' && pathname !== '') return trimmed;
  } catch {
    return trimmed;
  }
  return `${trimmed}/api`;
}

interface IndexerDeps {
  getIndexers: () => UsenetIndexer[];
  addIndexer: (indexer: Omit<UsenetIndexer, 'enabled'>) => UsenetIndexer;
  fetchIndexerCaps: (url: string, apiKey: string, indexerName?: string) => Promise<any>;
  proxyFetch: (url: string, options?: { headers?: Record<string, string>; method?: string; signal?: AbortSignal; body?: any }, indexerName?: string) => Promise<{ ok: boolean; status: number; statusText: string; text: () => Promise<string>; json: () => Promise<any>; headers: Map<string, string> }>;
}

export function createIndexerRoutes(deps: IndexerDeps): Router {
  const router = Router();
  const { getIndexers, addIndexer, fetchIndexerCaps, proxyFetch } = deps;

  router.get('/', (req, res) => {
    res.json(getIndexers());
  });

  // Add and run a test search (#327), the settings app's way to add an indexer: { name, url, apiKey, website? }.
  // A test search with the key runs first; only an indexer that passes it is saved. The result is said in words.
  router.post('/add', async (req, res) => {
    const body = req.body ?? {};
    const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    const name = text(body.name), apiKey = text(body.apiKey), website = text(body.website) || undefined;
    const refuse = (status: number, message: string) => res.status(status).json({ ok: false, message });
    if (!name) return refuse(400, 'Give the indexer a name.');
    let url: string;
    try {
      const u = new URL(text(body.url));
      if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('not http');
      url = normalizeNewznabUrl(u.href);
    } catch {
      return refuse(400, 'Enter the API address as a full web address, like https://indexer.example/api.');
    }
    if (!apiKey) return refuse(400, 'Paste your API key from the indexer.');
    if (getIndexers().some(i => i.name.toLowerCase() === name.toLowerCase())) {
      return refuse(409, `You already have an indexer called ${name}.`);
    }

    const tested = await runTestSearch(proxyFetch, url, apiKey, name, userAgent());
    if (!tested.ok) return res.status(422).json({ ok: false, message: tested.message });

    // What the indexer can search by; when its caps don't answer now, the search fetches them later.
    const caps = await fetchIndexerCaps(url, apiKey, name).catch(() => undefined);
    try {
      const added = addIndexer({ name, url, apiKey, website, ...(caps ? { caps } : {}) });
      res.json({ ok: true, message: `${added.name} is added. ${tested.message}`, indexer: { name: added.name, url: added.url } });
    } catch (error) {
      refuse(400, (error as Error).message);
    }
  });

  return router;
}
