/**
 * Settings routes — /api/settings, /api/config, /api/entry-styles
 *
 * GET  /api/config              — Full config for the frontend
 * PUT  /api/settings            — Update settings
 * POST /api/settings            — Update settings (backwards compatibility)
 * GET  /api/entry-styles        — Each entry style's preview (#337)
 */

import { Router } from 'express';
import type { Config } from '../types.js';
import { configData } from '../config/schema.js';
import { entryStylePreviews } from '../addon/entryStylePreview.js';

interface SettingsDeps {
  config: Config;
  updateSettings: (settings: Record<string, any>) => void;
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
    healthChecks: config.healthChecks,
    // Only the saved settings (#332): the wait times and the Sources checked at once are env only.
    ultimateFallback: { whenToResolve: config.ultimateFallback?.whenToResolve, healthCheckIndexers: config.ultimateFallback?.healthCheckIndexers },
    // What the Head start costs, for the Playback page's switch (#333): the NZBs it grabs a title, the Sources checked
    // at once (env only). Read only, and outside ultimateFallback so a save that sends the group back can't store it.
    headStartDownloads: config.ultimateFallback?.candidateCount,
    autoPlay: config.autoPlay,
    entryStyle: config.entryStyle,
    syncedIndexers: config.syncedIndexers,
  };
}

export function createSettingsRoutes(deps: SettingsDeps): Router {
  const router = Router();
  const { config, updateSettings } = deps;

  // Configuration API endpoint for frontend
  router.get('/config', (req, res) => {
    res.json(buildConfigResponse(config));
  });

  // Shared handler for PUT and POST /settings
  function handleSettingsUpdate(req: any, res: any) {
    try {
      updateSettings(req.body);
      res.json(buildConfigResponse(config));
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  }

  // Each entry style's preview for the Results page (#337): a made-up list, written as a real stream list is.
  router.get('/entry-styles', (req, res) => {
    res.json({ previews: entryStylePreviews() });
  });

  router.put('/settings', handleSettingsUpdate);
  // Keep POST for backwards compatibility
  router.post('/settings', handleSettingsUpdate);

  return router;
}
