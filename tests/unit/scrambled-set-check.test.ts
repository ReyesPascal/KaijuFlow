// The Play-time check reads the first article of every part of a Scrambled RAR set (#403, ADR 0005 amended
// 2026-12-01): AltMount reads each volume's first article when it imports, and a STAT cannot see one whose body is
// gone. Unscramble then reuses those reads. Through checkSource, the check the Walk and a clicked list entry call, and
// grabSourceNzb, the prepare's grab step after it, on the set captured in Pan's Labyrinth's drill-down
// (tests/fixtures/nzbs/scrambled-set-framestor.nzb, 139 parts .10 to .148).
// Run: npm run test:unit
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configData } from '../../src/config/index.ts';
import { cacheNzbContent } from '../../src/health/nzbContentCache.ts';
import { checkSource } from '../../src/play/playTimeCheck.ts';
import { grabSourceNzb } from '../../src/backends/sourceNzb.ts';
import { healthCheckConnectionCap } from '../../src/health/nntpConnection.ts';
import { capturedScrambledSet, startFakeNntp } from '../integration/parity/fake-nntp.mjs';
import { captureLogs } from './capture-logs.ts';

const FIXTURE = readFileSync(new URL('../fixtures/nzbs/scrambled-set-framestor.nzb', import.meta.url), 'utf8');
const servers: Array<{ close(): Promise<void> }> = [];
const savedHealthChecks = configData.healthChecks;
after(async () => {
  configData.healthChecks = savedHealthChecks;
  for (const s of servers) await s.close();
});

let n = 0;
/** The captured set under a fresh tag, its NZB cached under a fresh URL, a fake news server holding every article as
 *  the only health-check provider. */
async function capturedSource(opts: { delayMs?: number } = {}) {
  const tag = `unit${++n}`;
  const set = capturedScrambledSet(FIXTURE, { tag });
  const news = await startFakeNntp({ articles: set.articles, ...opts });
  servers.push(news);
  configData.healthChecks = { ...savedHealthChecks, providers: [news.provider()] } as typeof savedHealthChecks;
  const nzbUrl = `http://indexer.invalid/scrambled/${tag}.nzb`;
  cacheNzbContent(nzbUrl, set.nzb);
  const firstIds = new Set(set.parts.map((p: { firstId: string }) => p.firstId));
  return { set, news, source: { nzbUrl, title: `Scrambled ${tag}`, indexerName: 'Parity' }, firstIds };
}

test('the check reads every part\'s first article, and the prepare after it reads none again (#403)', async () => {
  const { set, news, source, firstIds } = await capturedSource();
  let result: Awaited<ReturnType<typeof checkSource>> | undefined;
  await captureLogs(async () => { result = await checkSource(source); });
  assert.equal(result?.status, 'verified_stored', result?.message);
  const read = news.state.reads.filter((id: string) => firstIds.has(id));
  assert.equal(new Set(read).size, set.parts.length, 'the check read the first article of every part');
  assert.equal(read.length, set.parts.length, 'each once');
  const before = news.state.reads.length;
  let nzb = '';
  await captureLogs(async () => { ({ nzb } = await grabSourceNzb(source, { budgetMs: 60000 })); });
  assert.deepEqual(news.state.reads.slice(before), [], 'Unscramble reads no article the check read');
  assert.notEqual(nzb, set.nzb, 'and the set goes up Unscrambled');
  assert.ok(nzb.includes('83c110c85b7a10dbe552390d02f8a068.part001.rar'), 'its parts renamed in real volume order');
});

test('a part whose first article answers STAT but not BODY blocks the set at the check (#403)', async () => {
  const { set, news, source } = await capturedSource();
  const part19 = set.parts.find((p: { name: string }) => p.name.endsWith('.19'))!;
  news.body(part19.firstId, '430 no such article');
  let result: Awaited<ReturnType<typeof checkSource>> | undefined;
  await captureLogs(async () => { result = await checkSource(source); });
  assert.equal(result?.status, 'blocked');
  assert.equal(result?.message, `First article missing: ${part19.name}: Fake News: 430 no such article`);
});

test('a first article the check could not read leaves the set to the prepare: no new refusal (#403)', async () => {
  // A read-error says nothing about the Source (ADR 0004): the check answers as it did before, and Unscramble reads
  // what is left (here it fails again, a read-error retried once, so nothing goes up and the Source is kept).
  const { set, news, source } = await capturedSource();
  const part19 = set.parts.find((p: { name: string }) => p.name.endsWith('.19'))!;
  news.body(part19.firstId, '403 internal fault');
  let result: Awaited<ReturnType<typeof checkSource>> | undefined;
  await captureLogs(async () => { result = await checkSource(source); });
  assert.equal(result?.status, 'verified_stored', result?.message);
});

test('the check reads the first articles side by side under the connection cap: the time it adds (#403)', async () => {
  // Each BODY answers after 40 ms. One by one, 139 parts would take 139 x 40 ms = 5.6 s; on the default cap's 8
  // connections they take about 139 / 8 = 18 rounds, 0.7 s. On Brain a first article took about 33 ms a part on 8
  // connections (ADR 0005, #46: 94 parts in 3.1 s), so a 139-part set adds about 4.6 s to its check: the reads its
  // Unscramble no longer makes after the press.
  const cap = healthCheckConnectionCap();
  const { set, news, source, firstIds } = await capturedSource({ delayMs: 40 });
  news.state.peak = 0;
  const started = Date.now();
  let result: Awaited<ReturnType<typeof checkSource>> | undefined;
  await captureLogs(async () => { result = await checkSource(source); });
  const took = Date.now() - started;
  assert.equal(result?.status, 'verified_stored', result?.message);
  assert.equal(news.state.reads.filter((id: string) => firstIds.has(id)).length, set.parts.length);
  assert.ok(news.state.peak <= cap, `at most the cap's ${cap} connections (${news.state.peak})`);
  assert.ok(took < set.parts.length * 40 / 2, `side by side, not one by one: ${took} ms for ${set.parts.length} parts`);
});
