// What this does:
//   Constants and static data used across the UI

// Mirrors DEFAULT_INDEXER_TIMEOUT_SECONDS in src/types.ts. Keep in sync.
export const DEFAULT_INDEXER_TIMEOUT_SECONDS = 15;

export const IP_REGEX = /\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/g;

// The list-time Smart and Fixed settings were deleted in #191: a Source is checked when it is played.
export const DEFAULT_HEALTH_CHECKS = {
  providers: [] as import('../types').UsenetProvider[],
  maxTotalConnections: 8,
  verifyTlsCertificates: true,
};

export const DEFAULT_CARD_ORDER = ['streaming', 'indexManager', 'proxy', 'ultimateFallback', 'healthChecks', 'autoPlay', 'cache', 'status', 'stats', 'power'];

