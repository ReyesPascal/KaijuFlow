/**
 * The one User-Agent KaijuFlow sends (#334): its own name and version on every request it makes (indexers, NZB grabs,
 * AltMount, the rest). The env var KAIJUFLOW_USER_AGENT replaces it. There is no setting.
 */
import { createRequire } from 'module';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

/** KaijuFlow's own User-Agent. */
export const DEFAULT_USER_AGENT = `KaijuFlow/${version}`;

/** The User-Agent of every request KaijuFlow makes, read afresh so the env override always applies. */
export function userAgent(): string {
  return process.env.KAIJUFLOW_USER_AGENT || DEFAULT_USER_AGENT;
}
