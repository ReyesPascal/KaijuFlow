// Try it's title in the play-time world (#391): its Sources offered on the fake indexer, and Try it asked through
// setup's route. Shared by try-it.mjs and try-it-slow.mjs.

/** Try it's title (GLOSSARY Try it, #391 answer 24). */
export const MARIO = { imdbId: 'tt6718170', name: 'The Super Mario Bros. Movie', year: '2023' };
const GB = 1024 ** 3;
let scenarioNo = 0;

/**
 * Offer Try it's title on the fake indexer, in list order (same quality, sizes going down, so KaijuFlow's sort keeps
 * it). Each spec: { kind: 'healthy' | 'dead' (articles missing: fails its Health check) | 'rejected' (passes its check,
 * AltMount fails its import) }. Tags are the scenario's own, so no scenario meets another's dead or ready marks.
 */
export function offerMario({ backend, indexer }, specs) {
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

/** The play-time world with Try it's title named by Cinemeta and `tryIt(method)`: setup's route asked (POST starts or
 *  joins a Try it, GET follows the one under way), answering { status, json }. */
export function tryItIn(w) {
  w.cinemeta.add(MARIO.imdbId, { name: MARIO.name, year: MARIO.year });
  w.tryIt = async (method = 'POST') => {
    const res = await fetch(`${w.kaijuflow}/api/setup/try`, { method });
    return { status: res.status, json: await res.json() };
  };
  return w;
}
