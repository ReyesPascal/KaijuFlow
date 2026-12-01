/**
 * Configuration Accessors
 *
 * Exports the `config` object with getter-based accessors that read from
 * the shared configData state. This is the main Config object consumed
 * by the rest of the application.
 *
 * Environment variable overrides follow the priority:
 *   env var > config.json > hardcoded default
 */

import type { Config, SearchConfig, HealthCheckConfig, AutoPlayConfig, SyncedIndexer, UltimateFallbackConfig, FilterConfig } from '../types.js';
import { PREFER_DEFAULT } from './resultsSettings.js';
import { DEFAULT_ENTRY_STYLE, type EntryStyle } from './entryStyle.js';
import { DEFAULT_INDEXER_TIMEOUT_SECONDS } from '../types.js';
import { configData } from './schema.js';
import { UF_TIMEOUT_DEFAULTS } from '../play/timeoutDefaults.js';
import { DEFAULT_HEALTH_CHECK_CONNECTION_CAP } from '../health/nntpConnection.js';

/** Parse a 'true'/'false' env var string. Returns undefined if not set. */
function envBool(name: string): boolean | undefined {
  const v = process.env[name];
  if (v === undefined || v === '') return undefined;
  return v.toLowerCase() === 'true' || v === '1';
}

/** Return env var value if set (non-empty), otherwise undefined. */
function envStr(name: string): string | undefined {
  const v = process.env[name];
  return v !== undefined && v !== '' ? v : undefined;
}

/** Parse an env var as an integer. Returns undefined if not set or invalid. */
function envInt(name: string): number | undefined {
  const v = process.env[name];
  if (v === undefined || v === '') return undefined;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : undefined;
}

/** Validate an env var against a list of allowed values. */
function envEnum<T extends string>(name: string, allowed: T[]): T | undefined {
  const v = envStr(name);
  return v !== undefined && (allowed as string[]).includes(v) ? v as T : undefined;
}

// Export config in the format expected by the rest of the app
export const config: Config = {
  get addonEnabled() {
    return configData.addonEnabled !== false;
  },
  get devDiagnostics() {
    return configData.devDiagnostics === true;
  },
  get indexers() {
    return configData.indexers;
  },
  get indexManager() {
    return envEnum('INDEX_MANAGER', ['newznab', 'prowlarr', 'nzbhydra']) || configData.indexManager;
  },
  get altmountUrl() {
    return envStr('ALTMOUNT_URL') || configData.altmountUrl;
  },
  get altmountApiKey() {
    return envStr('ALTMOUNT_API_KEY') || configData.altmountApiKey;
  },
  get altmountCategory() {
    return envStr('ALTMOUNT_CATEGORY') || configData.altmountCategory || 'kaijuflow';
  },
  get altmountPrepareTimeout() {
    // Env only (#332): owner-only tuning stays out of the release UI.
    return Math.max(1, envInt('ALTMOUNT_PREPARE_TIMEOUT') ?? 300);
  },
  get proxyMode() {
    return envEnum('PROXY_MODE', ['disabled', 'http']) || configData.proxyMode || 'disabled';
  },
  get proxyUrl() {
    return envStr('PROXY_URL') || configData.proxyUrl;
  },
  get proxyIndexers() {
    return configData.proxyIndexers;
  },
  /** The TMDB and TVDB keys. The search switches are fixed (searchSwitches.ts). */
  get searchConfig(): SearchConfig {
    return configData.searchConfig || {};
  },
  get cardOrder() {
    return configData.cardOrder;
  },
  get filters(): FilterConfig {
    return configData.filters || { sortOrder: PREFER_DEFAULT, enabledPriorities: { resolution: {} } };
  },
  get healthChecks(): HealthCheckConfig {
    const hc = configData.healthChecks;

    if (!hc) {
      const defaults: HealthCheckConfig = {
        providers: [],
        maxTotalConnections: DEFAULT_HEALTH_CHECK_CONNECTION_CAP,
        verifyTlsCertificates: true,
      };
      // Inject env-based NNTP provider if configured
      const envHost = envStr('HEALTH_CHECK_NNTP_HOST');
      if (envHost) {
        defaults.providers = [{
          id: 'env-provider',
          name: 'Primary Provider (env)',
          host: envHost,
          port: envInt('HEALTH_CHECK_NNTP_PORT') ?? 563,
          useTLS: envBool('HEALTH_CHECK_NNTP_TLS') ?? true,
          username: envStr('HEALTH_CHECK_NNTP_USER') ?? '',
          password: envStr('HEALTH_CHECK_NNTP_PASS') ?? '',
          enabled: true,
          type: 'pool',
        }];
      }
      return defaults;
    }

    // Build the result with defaults
    const result: HealthCheckConfig = {
      ...hc,
      maxTotalConnections: hc.maxTotalConnections ?? DEFAULT_HEALTH_CHECK_CONNECTION_CAP,
      verifyTlsCertificates: hc.verifyTlsCertificates !== false,
    };

    // Inject env-based NNTP provider (prepended so it takes priority)
    const envHost = envStr('HEALTH_CHECK_NNTP_HOST');
    if (envHost) {
      const envProvider = {
        id: 'env-provider',
        name: 'Primary Provider (env)',
        host: envHost,
        port: envInt('HEALTH_CHECK_NNTP_PORT') ?? 563,
        useTLS: envBool('HEALTH_CHECK_NNTP_TLS') ?? true,
        username: envStr('HEALTH_CHECK_NNTP_USER') ?? '',
        password: envStr('HEALTH_CHECK_NNTP_PASS') ?? '',
        enabled: true,
        type: 'pool' as const,
      };
      // Replace if already injected, otherwise prepend
      const existing = result.providers.findIndex(p => p.id === 'env-provider');
      if (existing >= 0) {
        result.providers[existing] = envProvider;
      } else {
        result.providers = [envProvider, ...result.providers];
      }
    }

    return result;
  },
  get autoPlay(): AutoPlayConfig {
    return configData.autoPlay || {
      enabled: true,
      method: 'firstFile',
      attributes: ['resolution', 'quality', 'edition'],
    };
  },
  get entryStyle(): EntryStyle {
    return configData.entryStyle ?? DEFAULT_ENTRY_STYLE;
  },
  get syncedIndexers(): SyncedIndexer[] {
    return configData.syncedIndexers || [];
  },
  get prowlarrUrl() {
    return envStr('PROWLARR_URL') || configData.prowlarrUrl;
  },
  get prowlarrApiKey() {
    return envStr('PROWLARR_API_KEY') || configData.prowlarrApiKey;
  },
  get prowlarrTimeoutEnabled() {
    return configData.prowlarrTimeoutEnabled ?? true;
  },
  get prowlarrTimeout() {
    return configData.prowlarrTimeout ?? DEFAULT_INDEXER_TIMEOUT_SECONDS;
  },
  get nzbhydraUrl() {
    return envStr('NZBHYDRA_URL') || configData.nzbhydraUrl;
  },
  get nzbhydraApiKey() {
    return envStr('NZBHYDRA_API_KEY') || configData.nzbhydraApiKey;
  },
  get nzbhydraUsername() {
    return envStr('NZBHYDRA_USERNAME') || configData.nzbhydraUsername || '';
  },
  get nzbhydraPassword() {
    return envStr('NZBHYDRA_PASSWORD') || configData.nzbhydraPassword || '';
  },
  get nzbhydraTimeoutEnabled() {
    return configData.nzbhydraTimeoutEnabled ?? true;
  },
  get nzbhydraTimeout() {
    return configData.nzbhydraTimeout ?? DEFAULT_INDEXER_TIMEOUT_SECONDS;
  },
  get easynewsEnabled() {
    return envBool('EASYNEWS_ENABLED') ?? configData.easynewsEnabled ?? false;
  },
  get easynewsUsername() {
    return envStr('EASYNEWS_USERNAME') || configData.easynewsUsername || '';
  },
  get easynewsPassword() {
    return envStr('EASYNEWS_PASSWORD') || configData.easynewsPassword || '';
  },
  get easynewsPagination() {
    return configData.easynewsPagination || false;
  },
  get easynewsMaxPages() {
    return configData.easynewsMaxPages || 3;
  },
  get easynewsTimeoutEnabled() {
    return configData.easynewsTimeoutEnabled ?? true;
  },
  get easynewsTimeout() {
    return configData.easynewsTimeout ?? DEFAULT_INDEXER_TIMEOUT_SECONDS;
  },
  get searchTimeoutOverride() {
    const raw = envInt('SEARCH_TIMEOUT');
    return raw !== undefined ? Math.max(1, Math.min(45, raw)) : undefined;
  },
  get easynewsMode() {
    return configData.easynewsMode || 'nzb';
  },
  get easynewsHealthCheck() {
    return configData.easynewsHealthCheck ?? true;
  },
  get ultimateFallback(): UltimateFallbackConfig {
    const ur = configData.ultimateFallback;
    const whenToResolve = envEnum('ULTIMATE_FALLBACK_WHEN_TO_RESOLVE', ['on-results', 'on-tile-selection']) ?? ur?.whenToResolve ?? 'on-results';
    // The rest is env only (#332): owner-only tuning stays out of the release UI.
    // How many Sources the Play-time check checks at once, from the top of the list down (#190, default 3).
    const candidateCount = Math.max(1, Math.min(10, envInt('ULTIMATE_FALLBACK_CANDIDATE_COUNT') ?? 3));
    const wait = (name: string, fallback: number) => Math.max(0, Math.min(90, envInt(name) ?? fallback));
    return {
      whenToResolve,
      candidateCount,
      waitTimes: {
        movies: wait('ULTIMATE_FALLBACK_PRIORITY_MOVIES_TIMEOUT', UF_TIMEOUT_DEFAULTS.movies),
        tv: wait('ULTIMATE_FALLBACK_PRIORITY_TV_TIMEOUT', UF_TIMEOUT_DEFAULTS.tv),
        seasonPack: wait('ULTIMATE_FALLBACK_PRIORITY_SEASON_PACK_TIMEOUT', UF_TIMEOUT_DEFAULTS.seasonPack),
      },
      healthCheckIndexers: ur?.healthCheckIndexers,
    };
  },
};

