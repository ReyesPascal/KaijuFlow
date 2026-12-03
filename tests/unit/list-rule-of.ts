// The list's rule for a test's search context (#449): Kaiju Search always asks the list's rule (`listRule`), so a test
// that calls it directly hands it the one the list path would, for a viewer's play of the title.
import { listRule, type ListRule } from '../../src/addon/listRule.ts';
import { flowTitleOf } from '../../src/parsers/searchFlow.ts';
import { makePlayContext } from '../../src/play/playContext.ts';
import type { SearchContext } from '../../src/addon/searchOrchestrator.ts';

export function listRuleOf(ctx: SearchContext): ListRule {
  const flow = flowTitleOf(ctx);
  return listRule({ flow, year: ctx.year, titleYear: ctx.titleYear },
    makePlayContext({ manifestKey: 'unit-test', type: ctx.type, imdbId: ctx.imdbId, season: ctx.season, episode: ctx.episode, flow }));
}

/** A search context with its list rule, as Kaiju Search's two arguments: `indexerSearch(...withListRule({ ... }))`. */
export const withListRule = (ctx: SearchContext): [SearchContext, ListRule] => [ctx, listRuleOf(ctx)];
