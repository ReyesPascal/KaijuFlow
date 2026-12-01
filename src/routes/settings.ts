/**
 * Settings routes — /api/settings, /api/config,
 *                   /api/proxy/status, /api/ip/local, /api/search-cache
 *
 * GET  /api/config              — Full config for the frontend
 * PUT  /api/settings            — Update settings
 * POST /api/settings            — Update settings (backwards compatibility)
 * GET  /api/proxy/status        — Test HTTP proxy connection
 * GET  /api/ip/local            — Get server's public IP (no proxy)
 * DELETE /api/search-cache      — Clear search results cache
 */

import { Router } from 'express';
import type { Config } from '../types.js';
import { configData } from '../config/schema.js';
import { getTvAllowMultiEpisode } from '../config/accessors.js';
import { clearMultiEpisodeDeadEntries } from '../play/streamCache.js';

interface SettingsDeps {
  config: Config;
  updateSettings: (settings: Record<string, any>) => void;
  testProxyConnection: (proxyUrl?: string) => Promise<any>;
  clearSearchCache: () => void;
}

/** Build the full config response object (shared by GET /config, PUT /settings, POST /settings) */
function buildConfigResponse(config: Config) {
  return {
    addonEnabled: config.addonEnabled,
    indexers: config.indexers.map(i => ({
      name: i.name,
      url: i.url,
      enabled: i.enabled,
      apiKey: i.apiKey,
      website: i.website,
      logo: i.logo,
      caps: i.caps,
      pagination: i.pagination,
      maxPages: i.maxPages,
      timeoutEnabled: i.timeoutEnabled,
      timeout: i.timeout,
    })),
    indexManager: config.indexManager,
    prowlarrUrl: config.prowlarrUrl,
    prowlarrApiKey: config.prowlarrApiKey,
    prowlarrTimeoutEnabled: config.prowlarrTimeoutEnabled,
    prowlarrTimeout: config.prowlarrTimeout,
    nzbhydraUrl: config.nzbhydraUrl,
    nzbhydraApiKey: config.nzbhydraApiKey,
    nzbhydraUsername: config.nzbhydraUsername,
    nzbhydraPassword: config.nzbhydraPassword,
    nzbhydraTimeoutEnabled: config.nzbhydraTimeoutEnabled,
    nzbhydraTimeout: config.nzbhydraTimeout,
    altmountUrl: config.altmountUrl,
    altmountApiKey: config.altmountApiKey,
    altmountCategory: config.altmountCategory,
    easynewsEnabled: config.easynewsEnabled,
    easynewsUsername: config.easynewsUsername,
    easynewsPassword: config.easynewsPassword,
    easynewsPagination: config.easynewsPagination,
    easynewsMaxPages: config.easynewsMaxPages,
    easynewsTimeoutEnabled: config.easynewsTimeoutEnabled,
    easynewsTimeout: config.easynewsTimeout,
    easynewsMode: config.easynewsMode,
    easynewsHealthCheck: config.easynewsHealthCheck,
    proxyMode: config.proxyMode,
    proxyUrl: config.proxyUrl,
    proxyIndexers: config.proxyIndexers,
    searchConfig: config.searchConfig,
    cardOrder: config.cardOrder,
    filters: config.filters,
    movieFilters: config.movieFilters,
    tvFilters: config.tvFilters,
    healthChecks: config.healthChecks,
    // Only the saved settings (#332): the wait times and the Sources checked at once are env only.
    ultimateFallback: { whenToResolve: config.ultimateFallback?.whenToResolve, healthCheckIndexers: config.ultimateFallback?.healthCheckIndexers },
    // What the Head start costs, for the Playback page's switch (#333): the NZBs it grabs a title, the Sources checked
    // at once (env only). Read only, and outside ultimateFallback so a save that sends the group back can't store it.
    headStartDownloads: config.ultimateFallback?.candidateCount,
    autoPlay: config.autoPlay,
    streamDisplayConfig: config.streamDisplayConfig,
    syncedIndexers: config.syncedIndexers,
  };
}

export function createSettingsRoutes(deps: SettingsDeps): Router {
  const router = Router();
  const { config, updateSettings, testProxyConnection, clearSearchCache } = deps;

  // Configuration API endpoint for frontend
  router.get('/config', (req, res) => {
    res.json(buildConfigResponse(config));
  });

  // Shared handler for PUT and POST /settings
  function handleSettingsUpdate(req: any, res: any) {
    try {
      const wasMultiEpAllowed = getTvAllowMultiEpisode(config);
      updateSettings(req.body);
      // Flush dead NZB entries blocked for multi-episode files when the effective TV value transitions false → true
      if (!wasMultiEpAllowed && getTvAllowMultiEpisode(config)) {
        clearMultiEpisodeDeadEntries();
      }
      res.json(buildConfigResponse(config));
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  }

  router.put('/settings', handleSettingsUpdate);
  // Keep POST for backwards compatibility
  router.post('/settings', handleSettingsUpdate);

  // HTTP proxy status endpoint
  router.get('/proxy/status', async (req, res) => {
    try {
      const proxyUrl = req.query.url as string | undefined;
      const result = await testProxyConnection(proxyUrl);
      res.json(result);
    } catch (error) {
      res.json({ connected: false, error: (error as Error).message });
    }
  });

  // Local (direct) IP endpoint — fetches public IP without any proxy
  router.get('/ip/local', async (req, res) => {
    try {
      const response = await fetch('https://api.ipify.org?format=json');
      const data = await response.json() as { ip: string };
      res.json({ ip: data.ip });
    } catch (error) {
      res.json({ ip: null, error: (error as Error).message });
    }
  });

  // Clear search results cache endpoint
  router.delete('/search-cache', (req, res) => {
    clearSearchCache();
    res.json({ success: true });
  });

  return router;
}
