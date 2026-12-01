// A fake Cinemeta (Stremio's title metadata) on loopback, so a scenario's title has a name and a year, as a real list
// has (#282: Search Flow judges each release against them). It answers only the movies a scenario adds, with the
// reply captured from Cinemeta (tests/fixtures/cinemeta/), the title's own fields replaced (a series added the same way,
// with no episodes listed, #382); any other ID gets 404
// with Cinemeta's HTML page, so a title no scenario adds stays unnamed, as before there was a fake.
// It also answers the 15 proof titles of spec #369 (films and shows) with Cinemeta's own replies, captured for them
// (tests/fixtures/cinemeta/proof-titles.json, `{ path: reply }`), unless a scenario adds the same ID.

/**
 * `capture`: the captured reply ({ meta }); `proofTitles`: Cinemeta's replies by path (`/meta/series/tt….json`).
 * Returns { url, add(imdbId, { name, year, type = 'movie' }) }.
 */
export async function createFakeCinemeta(listen, capture, proofTitles = {}) {
  const titles = new Map();
  const url = await listen((req, res) => {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    const m = /^\/meta\/(movie|series)\/([^/]+)\.json$/.exec(path);
    const t = m ? titles.get(`${m[1]}/${m[2]}`) : undefined;
    if (!t && proofTitles[path]) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(proofTitles[path]));
      return;
    }
    if (!t) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>Error</title>\n</head>\n<body>\n<pre>Cannot GET ${path.replace(/^\/meta/, '')}</pre>\n</body>\n</html>\n`);
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ...capture, meta: { ...capture.meta, id: m[2], imdb_id: m[2], type: m[1], name: t.name, releaseInfo: t.year, year: t.year, behaviorHints: { ...capture.meta.behaviorHints, defaultVideoId: m[2] } } }));
  });
  return { url, add(imdbId, { name, year, type = 'movie' }) { titles.set(`${type}/${imdbId}`, { name, year }); } };
}
