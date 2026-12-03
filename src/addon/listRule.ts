/**
 * What the list keeps (#449, spec #425; grilled in round 1 of `grill-arch-c23.md`): one fixed order, asked by every
 * place that needs it. The full list, the list served again from the saved search, the early list (Kaiju Search's
 * list deadline, #301), the backup indexers' test (#448), the late Sources and setup's Try it all ask this module;
 * Kaiju Search holds no rule of its own.
 *
 * The order: every Source tagged with its origin, dedup and pre-filter (the remake filter), Search Flow's marks (sure or
 * maybe, with why), dead marks (the Source memory's), the viewer's filters and sort (the Results settings), then the
 * Hunt's candidates.
 */

import { logStep } from '../utils/stepTiming.js';
import { deduplicateAndPreFilter, applyUserFilters } from './resultProcessor.js';
import { markSources, type FlowTitle } from '../parsers/searchFlow.js';
import { releaseSourcesOf } from './kaijuSearch.js';
import { candidatesOf } from './streamBuilder.js';
import { recall } from '../play/sourceMemory.js';
import type { PlayContext } from '../play/playContext.js';
import type { RegenerationCandidate } from '../play/types.js';

/** The title's facts the list's order reads: its Search Flow title, and the remake filter's. */
export interface ListFacts {
  flow: FlowTitle;
  hasRemake?: boolean;
  episodeName?: string;
  year?: string;
  titleYear?: string;
}

/** What the list keeps of a title's Releases (Kaiju Search's answer, or part of it), for one play context. */
export interface ListRule {
  /** The Releases the list keeps, in its order. `logged`: the list's own pass, with its step lines and logs. */
  keeps(found: any[], opts?: { logged?: boolean }): any[];
  /** Whether the list would keep a sure Source of these: the early list's test and the backup indexers' (#301, #448). */
  holdsSure(found: any[]): boolean;
  /** The Hunt's candidates of what the list keeps. */
  candidates(found: any[]): RegenerationCandidate[];
}

/** The list's rule for a title (its facts) and a play context (whose dead marks count). */
export function listRule(facts: ListFacts, play: PlayContext): ListRule {
  const keeps = (found: any[], { logged = false } = {}): any[] => {
    // Tag results with their origin (searchers don't emit it natively).
    const tagged = found.map(r => (r.origin ? r : { ...r, origin: 'indexer' }));
    if (logged) {
      console.log('');
      console.log('═══ Results Processing ' + '═'.repeat(40));
      console.log(`📊 Found ${tagged.length} total results (indexer: ${found.length})`);
    }
    const deduped = deduplicateAndPreFilter(tagged, facts.hasRemake, facts.episodeName, facts.year, facts.titleYear);
    const results = markSources(deduped.results, facts.flow), packs = markSources(deduped.deprioritizedPacks, facts.flow);
    // Dead marks on both main results and deprioritized packs: yearless season packs of remade shows take the
    // deprioritized path (applyRemakeFilter) and would otherwise bypass them.
    const filterStart = performance.now();
    const timings = { sortMs: 0 };
    const live = withoutDead(results, play, logged), livePacks = withoutDead(packs, play, logged);
    const kept = applyUserFilters(live, livePacks, logged ? { timings } : { quiet: true });
    if (logged) {
      // Step lines (#249): the filters (dead marks and the user's filters) and the sort, apart.
      logStep({ step: 'list_filter', ms: performance.now() - filterStart - timings.sortMs, results: results.length + packs.length, kept: kept.length });
      logStep({ step: 'list_sort', ms: timings.sortMs });
    }
    return kept;
  };
  return {
    keeps,
    holdsSure: found => keeps(found).some(s => s.flow === 'sure'),
    candidates: found => candidatesOf(keeps(found)),
  };
}

/** The Releases none of whose Sources carries the Release's dead mark (#300), for this play context. */
function withoutDead(results: any[], play: PlayContext, logged: boolean): any[] {
  const removed: { title: string; indexer: string }[] = [];
  const live = results.filter(r => {
    const dead = recall({ nzbUrl: r.link, title: r.title, sources: releaseSourcesOf(r) }, play).dead !== undefined;
    if (dead) removed.push({ title: r.title, indexer: r.indexerName || r.origin });
    return !dead;
  });
  if (removed.length > 0 && logged) {
    console.log(`🚫 Filtered ${removed.length} dead NZB(s) from results (${live.length} remaining)`);
    for (const { title, indexer } of removed) console.log(`   ✂️  "${title}" [${indexer}]`);
  }
  return live;
}
