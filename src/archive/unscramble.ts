/**
 * Unscramble (ADR 0005, spec #42).
 *
 * A Scrambled RAR set is a RAR set whose parts are named only by numbers
 * (`<name>.NN` / `<name>.NNN`) in an order that need not match the real
 * volume order. Some Backends (AltMount v0.4.0) read the name numbers as
 * volume numbers and reject a complete Source. Unscramble reads the real RAR5
 * volume number from the first article of each part, using the health-check
 * providers under the health-check connection cap, and renames the parts to
 * `<name>.partNN.rar` in that order.
 *
 * Only file names inside NZB subjects change: the rest of the NZB text
 * (segments, article ids, sizes, other files, <head>) is kept byte for byte.
 * Unscramble never throws for a Source: anything it can't finish returns the
 * original NZB with a reason, and the Backend decides (ADR 0004).
 *
 * At most one Unscramble reads first articles at a time, process-wide, first
 * come first served (#119): several Sources can be prepared at once, and
 * sharing the connection cap made each one slower than its time limit.
 *
 * The Play-time check reads the same first articles before the Source is handed
 * over (`checkFirstArticles`, #403): AltMount reads each volume's first article
 * when it imports, and a STAT cannot see one whose body is gone. Every volume
 * read is kept for as long as the check's NZB is (10 minutes), so the prepare's
 * Unscramble reads none of them again.
 */

import type * as net from 'net';
import type * as tls from 'tls';
import type { UsenetProvider } from '../types.js';
import { extractFilename } from '../health/fileClassifier.js';
import { NntpConnectionPool, DEFAULT_HEALTH_CHECK_CONNECTION_CAP } from '../health/nntpConnection.js';
import { downloadSegment, ArticleAnswerError } from './nntpSegmentDownloader.js';
import { readRar5VolumeNumber } from './rar5Parser.js';

/** Why the NZB came back unchanged. */
export type UnscrambleReason =
  | 'not-scrambled'     // no Scrambled RAR set in the NZB, from names alone (no reads made; a 7z set too, #193)
  | 'no-provider'       // no enabled health-check provider
  | 'missing-article'   // a part's first article is on no provider: each answered 430 or sent no data, asked twice (#403)
  | 'read-error'        // a first article couldn't be read (a connection error, or an answer other than 430)
  | 'not-rar5'          // a part isn't RAR5 (RAR4, a 7z set under a hash name, encrypted headers)
  | 'duplicate-volume'  // two parts claim the same volume number
  | 'volume-gap'        // the real volume numbers don't cover 0..N-1
  | 'timeout'           // the time limit ran out first
  | 'stopped';          // the caller stopped it (its Walk ended, GLOSSARY: Walk): reads cut off, connections closed

export interface UnscrambleResult {
  /** NZB text to upload: Unscrambled when `changed`, else the original. */
  nzb: string;
  changed: boolean;
  /** Set when unchanged. */
  reason?: UnscrambleReason;
  /** When a part's first article could not be read (missing-article, read-error, not-rar5): which part, the provider,
   *  and its answer or the error (#403, #404), e.g. `<hash>.19: Newshosting: 430 no such article`. */
  why?: string;
  /** Parts renamed when `changed`; else parts in number-named groups (0 when there is none). */
  parts: number;
  /** Time taken, in ms, the wait for the turn included. */
  ms: number;
  /** Part of `ms` spent waiting for the turn (0 when there was no wait). */
  waitMs: number;
}

export interface UnscrambleOptions {
  /** Most parallel reads (= connections). Default: the health-check connection cap default. */
  connections?: number;
  /**
   * Most time for the whole call, the wait for the turn included (the prepare
   * budget). No limit when unset. If it runs out while waiting, the original
   * comes back with reason `timeout` and nothing is read.
   */
  budgetMs?: number;
  /** Stops the call when it aborts, in the wait for the turn or mid-read: the original comes back with reason `stopped`. */
  stop?: AbortSignal;
}

/** A number-named file's name and the message id of its first article (its lowest-numbered segment). */
interface NamedFirst {
  name: string;
  firstArticleId: string;
}

interface Part extends NamedFirst {
  /** Index range of the subject attribute value in the NZB text. */
  subjectStart: number;
  subjectEnd: number;
  /** Raw (XML-escaped) subject attribute value. */
  rawSubject: string;
}

interface ScrambledSet<P extends NamedFirst = Part> {
  base: string;
  parts: P[];
}

/** Most time one Unscramble may read, from the start of its turn (#119), and the Play-time check's read of the same
 *  first articles (#403); the prepare budget still caps Unscramble's. */
export const UNSCRAMBLE_TIME_LIMIT_MS = 15000;

type ReadFailure = 'missing-article' | 'read-error' | 'not-rar5';

/** Why a first article gave no volume: the failure, and the news server's answer or the error (#403). */
interface ReadFailed {
  failure: ReadFailure;
  why: string;
}

const NUMBER_NAMED = /^(.+)\.(\d{2,3})$/;
/** A 7z set's parts (`<name>.7z.001` ...): named as 7z, not by numbers alone, so never read (#193). */
const SEVEN_ZIP_BASE = /\.7z$/i;

/**
 * Unscramble the NZB's Scrambled RAR set(s). Waits for its turn first;
 * `timeLimitMs` counts from the start of the turn, capped by what is left of
 * `opts.budgetMs`. On timeout or a stop (`opts.stop`) reads stop, connections
 * close and the original comes back.
 */
export async function unscrambleNzb(
  nzb: string,
  providers: UsenetProvider[],
  timeLimitMs: number,
  opts: UnscrambleOptions = {},
): Promise<UnscrambleResult> {
  const started = Date.now();
  let waitMs = 0;
  const done = (r: Omit<UnscrambleResult, 'ms' | 'waitMs'>): UnscrambleResult => ({ ...r, ms: Date.now() - started, waitMs });

  const sets = findScrambledSets(nzb);
  const parts = sets.reduce((n, s) => n + s.parts.length, 0);
  if (parts === 0) return done({ nzb, changed: false, reason: 'not-scrambled', parts });

  const ordered = [
    ...providers.filter(p => p.enabled && p.type === 'pool'),
    ...providers.filter(p => p.enabled && p.type !== 'pool'),
  ];
  if (ordered.length === 0) return done({ nzb, changed: false, reason: 'no-provider', parts });

  const { stop } = opts;
  if (stop?.aborted) return done({ nzb, changed: false, reason: 'stopped', parts });
  let onStop = () => {};
  const stopped = new Promise<'stopped'>(resolve => { onStop = () => resolve('stopped'); });
  stop?.addEventListener('abort', onStop, { once: true });
  try {
    const asked = Date.now();
    const turn = takeTurn(opts.budgetMs === undefined ? undefined : opts.budgetMs - (asked - started));
    const release = await Promise.race([turn, stopped]);
    waitMs = Date.now() - asked;
    if (release === 'stopped') {
      // The turn may still come: it is ended at once, so the next Unscramble is not kept waiting.
      void turn.then(end => end?.());
      return done({ nzb, changed: false, reason: 'stopped', parts });
    }
    if (!release) return done({ nzb, changed: false, reason: 'timeout', parts });
    const limitMs = opts.budgetMs === undefined ? timeLimitMs : Math.min(timeLimitMs, opts.budgetMs - (Date.now() - started));
    const reader = new FirstArticleReader(ordered, opts.connections ?? DEFAULT_HEALTH_CHECK_CONNECTION_CAP);
    let timer: NodeJS.Timeout | undefined;
    const timedOut = new Promise<'timeout'>(resolve => { timer = setTimeout(() => resolve('timeout'), Math.max(0, limitMs)); });
    try {
      // Each number-named group is decided on its own: a non-RAR split next to
      // a Scrambled RAR set stays as it is, and the RAR set is still renamed.
      const renames = new Map<Part, string>();
      let first: SetFailed | undefined;
      for (const set of sets) {
        const outcome = await Promise.race([unscrambleSet(set, reader), timedOut, stopped]);
        if (outcome === 'timeout' || outcome === 'stopped') return done({ nzb, changed: false, reason: outcome, parts });
        if (outcome instanceof Map) for (const [part, name] of outcome) renames.set(part, name);
        else first ??= outcome;
      }
      if (renames.size === 0) return done({ nzb, changed: false, reason: first?.reason, ...(first?.why ? { why: first.why } : {}), parts });
      return done({ nzb: applyRenames(nzb, renames), changed: true, parts: renames.size });
    } finally {
      clearTimeout(timer);
      reader.stop();
      release();
    }
  } finally {
    stop?.removeEventListener('abort', onStop);
  }
}

/** Unscrambles waiting for their turn, oldest first. */
const waiting: Array<() => void> = [];
let turnTaken = false;

/**
 * Wait for this Unscramble's turn to read first articles (one at a time,
 * process-wide, first come first served). Resolves with the function that ends
 * the turn, or null when `maxWaitMs` runs out first (no limit when unset).
 */
function takeTurn(maxWaitMs?: number): Promise<(() => void) | null> {
  let ended = false;
  const endTurn = () => {
    if (ended) return;
    ended = true;
    const next = waiting.shift();
    if (next) next(); else turnTaken = false;
  };
  if (!turnTaken) {
    turnTaken = true;
    return Promise.resolve(endTurn);
  }
  return new Promise(resolve => {
    let timer: NodeJS.Timeout | undefined;
    const start = () => { clearTimeout(timer); resolve(endTurn); };
    waiting.push(start);
    if (maxWaitMs !== undefined) {
      timer = setTimeout(() => {
        const at = waiting.indexOf(start);
        if (at >= 0) waiting.splice(at, 1);
        resolve(null);
      }, Math.max(0, maxWaitMs));
    }
  });
}

/** Why one set stays as it is: the reason, and for a read that failed, which and how (#403). */
interface SetFailed {
  reason: UnscrambleReason;
  why?: string;
}

/**
 * New part names for one set, or why it stays as it is. Renamed only when
 * every part was read, every part is RAR5, and the volume numbers are unique
 * and cover 0..N-1.
 */
async function unscrambleSet(set: ScrambledSet, reader: FirstArticleReader): Promise<Map<Part, string> | SetFailed> {
  const read = await reader.readAll(set.parts);
  if (!(read instanceof Map)) return { reason: read.failure, why: read.why };
  const volumes = set.parts.map(p => read.get(p)!);
  if (new Set(volumes).size !== volumes.length) return { reason: 'duplicate-volume' };
  if (volumes.some(v => v < 0 || v >= volumes.length)) return { reason: 'volume-gap' };
  const width = Math.max(2, String(set.parts.length).length);
  return new Map(set.parts.map((p, i) => [p, `${set.base}.part${String(volumes[i] + 1).padStart(width, '0')}.rar`]));
}

/** Number-named files of the NZB text grouped by base name (a 7z set's parts left out); groups of at least two parts. */
function findScrambledSets(nzb: string): ScrambledSet[] {
  const files: Part[] = [];
  const fileRe = /<file\b[^>]*?\bsubject\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/file>/dg;
  for (const m of nzb.matchAll(fileRe)) {
    const rawSubject = m[1];
    const first = firstSegment(m[2]);
    if (!first) continue;
    const [subjectStart, subjectEnd] = m.indices![1];
    files.push({ subjectStart, subjectEnd, rawSubject, name: extractFilename(xmlUnescape(rawSubject)).trim(), firstArticleId: first });
  }
  return numberNamedSets(files);
}

/** Files named only by a number (`<name>.NN`, `<name>.NNN`) grouped by base name, a 7z set's parts left out; groups
 *  of at least two parts, each in the order given. The one rule for Unscramble and the Play-time check (#403). */
function numberNamedSets<P extends NamedFirst>(files: P[]): ScrambledSet<P>[] {
  const groups = new Map<string, P[]>();
  for (const file of files) {
    const numbered = NUMBER_NAMED.exec(file.name);
    if (!numbered || SEVEN_ZIP_BASE.test(numbered[1])) continue;
    groups.set(numbered[1], [...(groups.get(numbered[1]) ?? []), file]);
  }
  return [...groups].filter(([, list]) => list.length >= 2).map(([base, parts]) => ({ base, parts }));
}

/** A message id as an NZB lists it, the way it is asked for and remembered: no spaces, no angle brackets. */
function articleKey(id: string): string {
  return id.trim().replace(/^<|>$/g, '');
}

/** What the Play-time check's read of a Scrambled RAR set found (#403). */
export interface FirstArticleCheck {
  /** Parts in number-named sets: 0 when the NZB has none (nothing was read). */
  parts: number;
  /** Parts whose volume is known after the read: all of them unless a read failed or the time ran out. */
  read: number;
  /** A part whose first article is missing (430 from every provider) or holds no data, each asked twice: the part, the
   *  provider and its answer, e.g. `<hash>.19: Newshosting: 430 no such article`. AltMount cannot import the set. */
  missing?: string;
  ms: number;
}

/**
 * The Play-time check's read of the NZB's Scrambled RAR set(s) (#403, ADR 0005 amended 2026-12-01): the first article
 * of every number-named part, read as Unscramble reads them, on the check's connections under the one cap (`pool`: the
 * Walk's, so a stop cuts the reads off; its own otherwise). AltMount reads each volume's first article when it imports,
 * and a STAT cannot see one whose body is gone: `missing` names a part whose first article is missing or holds no data.
 * A read that fails otherwise, a part that isn't RAR5 and the time limit answer nothing: the check goes on as before,
 * and Unscramble reads what is left. Every volume read is kept (10 minutes), so the prepare's Unscramble reads none again.
 */
export async function checkFirstArticles(
  files: NamedFirst[],
  providers: UsenetProvider[],
  opts: { pool?: NntpConnectionPool; connections?: number; timeLimitMs?: number } = {},
): Promise<FirstArticleCheck> {
  const started = Date.now();
  const sets = numberNamedSets(files.map(f => ({ name: f.name, firstArticleId: articleKey(f.firstArticleId) })));
  const parts = sets.reduce((n, s) => n + s.parts.length, 0);
  const ordered = [
    ...providers.filter(p => p.enabled && p.type === 'pool'),
    ...providers.filter(p => p.enabled && p.type !== 'pool'),
  ];
  if (parts === 0 || ordered.length === 0) return { parts, read: 0, ms: 0 };
  const reader = new FirstArticleReader(ordered, opts.connections ?? DEFAULT_HEALTH_CHECK_CONNECTION_CAP, opts.pool);
  let timer: NodeJS.Timeout | undefined;
  const timedOut = new Promise<'timeout'>(resolve => { timer = setTimeout(() => resolve('timeout'), opts.timeLimitMs ?? UNSCRAMBLE_TIME_LIMIT_MS); });
  const answer = (missing?: string): FirstArticleCheck => ({
    parts,
    read: sets.reduce((n, s) => n + s.parts.filter(p => recallVolume(p.firstArticleId) !== undefined).length, 0),
    ...(missing ? { missing } : {}),
    ms: Date.now() - started,
  });
  try {
    // Each set on its own, as Unscramble decides them: a non-RAR split beside a Scrambled RAR set stops only its own read.
    for (const set of sets) {
      const read = await Promise.race([reader.readAll(set.parts), timedOut]);
      if (read === 'timeout') break;
      if (!(read instanceof Map) && read.failure === 'missing-article') return answer(read.why);
    }
    return answer();
  } finally {
    clearTimeout(timer);
    reader.stop();
  }
}

/**
 * The volume of a first article read (by the Play-time check or an Unscramble), kept as long as the check's NZB is
 * (nzbContentCache, 10 minutes): the prepare after a check reads none of them again (#403). An article never changes;
 * the time limit is for one taken down since.
 */
const VOLUME_MEMORY_MS = 10 * 60 * 1000;
const VOLUME_MEMORY_MOST = 20000;
const volumesRead = new Map<string, { volume: number; at: number }>();

function recallVolume(messageId: string): number | undefined {
  const kept = volumesRead.get(messageId);
  if (kept && Date.now() - kept.at <= VOLUME_MEMORY_MS) return kept.volume;
  if (kept) volumesRead.delete(messageId);
  return undefined;
}

function rememberVolume(messageId: string, volume: number): void {
  volumesRead.delete(messageId);
  volumesRead.set(messageId, { volume, at: Date.now() });
  if (volumesRead.size > VOLUME_MEMORY_MOST) volumesRead.delete(volumesRead.keys().next().value!);
}

/**
 * The Play-time check read this first article already, for the archive header (#403): when it is a RAR5 volume, its
 * volume serves the reads after it, so no part's first article is read twice.
 */
export function noteFirstArticle(messageId: string, data: Buffer): void {
  const volume = readRar5VolumeNumber(data);
  if (volume !== null) rememberVolume(articleKey(messageId), volume);
}

/** Message id of the lowest-numbered segment in a <file> body. */
function firstSegment(fileBody: string): string | null {
  let best: { n: number; id: string } | null = null;
  for (const s of fileBody.matchAll(/<segment\b([^>]*)>([^<]*)<\/segment>/g)) {
    const n = parseInt(/\bnumber\s*=\s*"(\d+)"/.exec(s[1])?.[1] ?? '', 10);
    const id = xmlUnescape(s[2].trim()).replace(/^<|>$/g, '');
    if (!id || !Number.isFinite(n)) continue;
    if (!best || n < best.n) best = { n, id };
  }
  return best?.id ?? null;
}

/** Swap each part's file name inside its subject; nothing else in the text moves. */
function applyRenames(nzb: string, renames: Map<Part, string>): string {
  const edits = [...renames].sort(([a], [b]) => b.subjectStart - a.subjectStart);
  let out = nzb;
  for (const [part, newName] of edits) {
    const oldEscaped = xmlEscape(part.name);
    const at = part.rawSubject.indexOf(oldEscaped);
    const subject = at >= 0
      ? part.rawSubject.slice(0, at) + xmlEscape(newName) + part.rawSubject.slice(at + oldEscaped.length)
      : xmlEscape(xmlUnescape(part.rawSubject).replace(part.name, newName));
    out = out.slice(0, part.subjectStart) + subject + out.slice(part.subjectEnd);
  }
  return out;
}

/**
 * BODY of one article on `socket`, asked again once when the server says it is missing (430) or sends it with no data
 * (AltMount's "First segment has no data": no volume header to read): a news server's backends can disagree for a
 * moment (#403; AltMount asks a 430 twice too). Its bytes, or why it is missing. Any other failure throws (an
 * ArticleAnswerError when the server answered).
 */
async function askTwice(socket: net.Socket | tls.TLSSocket, messageId: string): Promise<{ data: Buffer } | { missing: string }> {
  let why = '';
  for (let ask = 0; ask < 2; ask++) {
    try {
      const data = await downloadSegment(socket, messageId);
      if (data.length > 0) return { data };
      why = 'no data';
    } catch (err) {
      if (!(err instanceof ArticleAnswerError) || !err.missing) throw err;
      why = err.answer;
    }
  }
  return { missing: why };
}

export function xmlUnescape(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    const k = e.toLowerCase();
    if (k === 'amp') return '&';
    if (k === 'lt') return '<';
    if (k === 'gt') return '>';
    if (k === 'quot') return '"';
    if (k === 'apos') return "'";
    return String.fromCodePoint(k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  });
}

export function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Reads first articles in parallel (at most `connections` at once), trying
 * providers in order for each part. Every connection goes through the
 * health-check connection cap: its own pool's, or the one it is lent (the
 * Play-time check's, #403). A volume read in the last 10 minutes is not read
 * again. `stop()` ends all reads and closes the sockets it holds.
 */
class FirstArticleReader {
  private readonly pool: NntpConnectionPool;
  private readonly ownsPool: boolean;
  private inFlight = new Set<net.Socket | tls.TLSSocket>();
  private stopped = false;

  constructor(private providers: UsenetProvider[], private connections: number, lent?: NntpConnectionPool) {
    this.pool = lent ?? new NntpConnectionPool();
    this.ownsPool = lent === undefined;
  }

  /**
   * Volume per part, or why a part couldn't be read (its `why` names the part). After a failure no new part is read,
   * but the reads under way finish, and a fact about the post among them (a missing article, a part that isn't RAR5)
   * is the answer rather than a read-error, which says nothing about it (#403).
   */
  async readAll<P extends NamedFirst>(parts: P[]): Promise<Map<P, number> | ReadFailed> {
    const result = new Map<P, number>();
    let fact: ReadFailed | null = null;
    let readError: ReadFailed | null = null;
    let next = 0;
    const worker = async () => {
      while (!this.stopped && fact === null && readError === null && next < parts.length) {
        const part = parts[next++];
        const outcome = await this.readVolume(part.firstArticleId);
        if (typeof outcome === 'number') { result.set(part, outcome); continue; }
        const failed = { failure: outcome.failure, why: `${part.name}: ${outcome.why}` };
        if (failed.failure === 'read-error') readError ??= failed;
        else fact ??= failed;
      }
    };
    const workers = Math.max(1, Math.min(parts.length, Math.floor(this.connections) || 1));
    await Promise.all(Array.from({ length: workers }, worker));
    return fact ?? readError ?? result;
  }

  /**
   * One first article's RAR5 volume number (a volume read in the last 10 minutes is not read again), each provider
   * asked in turn. Missing only when every provider said so, a 430 or no data, asked twice (#403). A provider whose
   * read failed (a connection error, or an answer other than 430) makes it a read-error, since that provider may still
   * hold it.
   */
  private async readVolume(messageId: string): Promise<number | ReadFailed> {
    const known = recallVolume(messageId);
    if (known !== undefined) return known;
    let missing: string | null = null;
    let failed: string | null = null;
    for (const provider of this.providers) {
      if (this.stopped) return { failure: 'read-error', why: 'stopped' };
      let socket: net.Socket | tls.TLSSocket | undefined;
      try {
        socket = await this.pool.acquire(provider);
        if (this.stopped) { socket.destroy(); return { failure: 'read-error', why: 'stopped' }; }
        this.inFlight.add(socket);
        const got = await askTwice(socket, messageId);
        this.inFlight.delete(socket);
        this.pool.release(provider, socket);
        if ('missing' in got) { missing = `${provider.name}: ${got.missing}`; continue; }
        const volume = readRar5VolumeNumber(got.data);
        if (volume === null) return { failure: 'not-rar5', why: 'not a RAR5 volume' };
        rememberVolume(messageId, volume);
        return volume;
      } catch (err) {
        if (socket) {
          this.inFlight.delete(socket);
          // A status line came back: the connection itself is fine.
          if (err instanceof ArticleAnswerError) this.pool.release(provider, socket);
          else socket.destroy();
        }
        failed = `${provider.name}: ${err instanceof ArticleAnswerError ? err.answer : (err as Error).message}`;
      }
    }
    if (failed !== null || missing === null) return { failure: 'read-error', why: failed ?? 'no provider asked' };
    return { failure: 'missing-article', why: missing };
  }

  stop(): void {
    this.stopped = true;
    for (const s of this.inFlight) s.destroy();
    this.inFlight.clear();
    // A lent pool (the Walk's) goes on serving its checks: only the reader's own pool is closed.
    if (this.ownsPool) this.pool.destroyAll();
  }
}
