// The world the settings app's browser tests run in (seam 1 of spec #323, #324): the real KaijuFlow server process
// (dist/server.js) serving the built UI (ui/dist), on its own config.json, with everything it talks to faked on
// loopback: AltMount (the Parity fake), the Usenet provider (the fake news server), a Newznab indexer, TMDB and TVDB.
// TMDB and TVDB live at fixed https addresses, so the server starts with redirect-lookups.mjs, which sends those
// requests to the fakes. Later page tickets drive these fakes through the pages; the page addresses and the shell
// need only the server.
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createFakeAltmount } from '../parity/fake-altmount.mjs';
import { startFakeNntp } from '../parity/fake-nntp.mjs';
import { createFakeTvdb, TVDB_KEY } from '../parity/fake-tvdb.mjs';

export const UI_WORLD_BOUNDARIES = [
  'The real server process (dist/server.js) serving the built UI (ui/dist) on its own config.json and users.json',
  'Fake AltMount, fake news server, fake Newznab indexer, fake TMDB and fake TVDB on loopback; fabricated keys',
  'Headless Chromium (Playwright) as the viewer',
];

export const TMDB_KEY = 'synthetic-tmdb-key';
export { TVDB_KEY };

/** A Newznab indexer that answers caps and finds nothing; `asked` lists each request's `t`. */
async function createFakeIndexer(listen) {
  const asked = [];
  const url = await listen((req, res) => {
    const t = new URL(req.url, 'http://127.0.0.1').searchParams.get('t');
    asked.push(t);
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.end(t === 'caps'
      ? '<?xml version="1.0" encoding="UTF-8"?><caps><searching><search available="yes" supportedParams="q"/>'
        + '<movie-search available="yes" supportedParams="q,imdbid"/><tv-search available="yes" supportedParams="q,imdbid,season,ep"/></searching></caps>'
      : '<rss xmlns:newznab="http://www.newznab.com/DTD/2010/feeds/attributes/"><channel><newznab:response total="0" offset="0"/></channel></rss>');
  });
  return { url: url + '/api', asked };
}

/** TMDB's API v3 as far as KaijuFlow uses it: the key check (configuration) and finding a title by IMDb id (nothing). */
async function createFakeTmdb(listen) {
  const asked = [];
  const url = await listen((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    asked.push(`${req.method} ${u.pathname}`);
    const key = u.searchParams.get('api_key') ?? (req.headers.authorization ?? '').replace(/^Bearer /, '');
    res.setHeader('Content-Type', 'application/json');
    if (key !== TMDB_KEY) {
      res.statusCode = 401;
      return res.end(JSON.stringify({ status_code: 7, status_message: 'Invalid API key: You must be granted a valid key.', success: false }));
    }
    if (u.pathname === '/3/configuration') return res.end(JSON.stringify({ images: {}, change_keys: [] }));
    if (u.pathname.startsWith('/3/find/')) return res.end(JSON.stringify({ movie_results: [], tv_results: [] }));
    res.statusCode = 404;
    res.end(JSON.stringify({ status_code: 34, status_message: 'The resource you requested could not be found.', success: false }));
  });
  return { url, asked };
}

/**
 * Start the fakes, write KaijuFlow's config.json pointing at them (with `config` merged over it) and start the real
 * server. Returns { base, backend, news, indexer, tmdb, tvdb, setupUser(), stop(), log() }.
 */
export async function createUiWorld({ root, config = {} }) {
  const servers = [];
  const listen = async (handler) => {
    const s = http.createServer(handler);
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    servers.push(s);
    return 'http://127.0.0.1:' + s.address().port;
  };
  if (!fs.existsSync(root + '/ui/dist/index.html')) throw new Error('UI-NOT-BUILT: ui/dist/index.html is missing (npm run test:integration builds it)');

  const backend = await createFakeAltmount(listen);
  const news = await startFakeNntp();
  const indexer = await createFakeIndexer(listen);
  const tmdb = await createFakeTmdb(listen);
  const tvdb = await createFakeTvdb(listen);

  const data = {};
  backend.configure(data);
  Object.assign(data, {
    healthChecks: { providers: [news.provider()] },
    indexers: [{ name: 'Fake indexer', url: indexer.url, apiKey: 'synthetic-indexer-key', enabled: true,
      caps: { version: 2, movieSearchParams: ['q', 'imdbid'], tvSearchParams: ['q', 'imdbid'] } }],
    ...config,
  });
  fs.mkdirSync(root + '/config', { recursive: true });
  fs.writeFileSync(root + '/config/config.json', JSON.stringify(data));

  const port = await listen(() => {}).then((u) => { servers.pop().close(); return Number(new URL(u).port); });
  let out = '';
  const app = spawn(process.execPath, ['--import', root + '/ui-world/redirect-lookups.mjs', root + '/dist/server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port), UI_WORLD_TMDB: tmdb.url, UI_WORLD_TVDB: tvdb.url },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  app.stdout.on('data', (d) => { out += d; });
  app.stderr.on('data', (d) => { out += d; });
  const base = `http://127.0.0.1:${port}`;
  for (const end = Date.now() + 30_000; ; await new Promise((r) => setTimeout(r, 100))) {
    if (app.exitCode !== null) throw new Error('KaijuFlow exited at startup:\n' + out);
    if (await fetch(base + '/health').then((r) => r.ok, () => false)) break;
    if (Date.now() > end) throw new Error('KaijuFlow did not answer /health in 30 s:\n' + out);
  }

  return {
    base, backend, news, indexer, tmdb, tvdb,
    /** Create KaijuFlow's first user through its API; returns { token, manifestKey }. */
    async setupUser(username = 'viewer', password = 'synthetic-password') {
      const r = await fetch(base + '/api/auth/setup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      const j = await r.json();
      if (!r.ok) throw new Error('setup failed: ' + JSON.stringify(j));
      return { token: j.token, manifestKey: j.manifests[0].id, username, password };
    },
    log: () => out,
    async stop() {
      if (app.exitCode === null) {
        const gone = new Promise((r) => app.once('exit', r));
        app.kill('SIGKILL');
        await gone;
      }
      await news.close();
      for (const s of servers) s.closeAllConnections?.(), s.close();
    },
  };
}
