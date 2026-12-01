/**
 * HTTP Server
 *
 * Express app serving the React UI, Stremio addon manifest, and all API routes.
 * Default port: 1337 (override with PORT env var).
 */


import './logBuffer.js';
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import addonSDK from 'stremio-addon-sdk';
import addon, { clearSearchCache, addonManifest, findSources } from './addon/index.js';
import { config, getIndexers, addIndexer, updateIndexer, deleteIndexer, reorderIndexers, reorderSyncedIndexers, updateSettings, getProviders, addProvider, updateProvider, deleteProvider, reorderProviders } from './config/index.js';
import { getLogBuffer, subscribeToLogs } from './logBuffer.js';
import { getAllStats, getIndexerStats, resetIndexerStats, resetAllStats, runStaleIndexerStatsCleanup } from './statsTracker.js';
import { handleStream, isStreamCached, saveCacheToDisk } from './play/index.js';
import { proxyFetch, testProxyConnection } from './proxy.js';
import { fetchIndexerCaps } from './parsers/newznabClient.js';
import { prefetchIndexerCaps } from './addon/searchOrchestrator.js';
import { hasAnyUsers, createUser, authenticateUser, changePassword, generateToken, verifyToken, getUserById, getManifests, createManifest, updateManifest, regenerateManifest, deleteManifest } from './auth/auth.js';
import { createManifestRoutes } from './routes/manifests.js';
import { requireAuth, validateManifestKey } from './auth/authMiddleware.js';
import { requestContext } from './requestContext.js';
import { resolveBaseUrl } from './utils/urlHelpers.js';
import { UI_PAGE_PATH, OLD_UI_PATH } from './uiPages.js';
import { initAnimeDatabase, startDailyRefresh, stopDailyRefresh, getDatabaseStatus } from './anime/animeDatabase.js';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'node:module';

const _require = createRequire(import.meta.url);
const { version: APP_VERSION } = _require('../package.json');

// Route modules
import { createAuthRoutes, createPasswordRoute } from './routes/auth.js';
import { createIndexerRoutes } from './routes/indexers.js';
import { createIndexerTableRoutes } from './routes/indexerTable.js';
import { createIntegrationRoutes } from './routes/integrations.js';
import { createSettingsRoutes } from './routes/settings.js';
import { createPlayApiRoutes, createPlayStreamRoutes } from './routes/play.js';
import { createEasynewsProxyRoutes } from './routes/easynewsProxy.js';
import { createHealthCheckRoutes } from './routes/healthCheck.js';
import { builtInAltmountError, ensureBuiltInAltmount, isAltmountBuiltIn, startBuiltInAltmountSetup } from './backends/altmountSetup.js';
import { getActiveBackend } from './backends/index.js';
import { configData, saveConfigFile } from './config/index.js';
import { bindVerifyTlsCertificates } from './health/nntpConnection.js';
import { createExternalApiRoutes } from './routes/externalApis.js';
import { createStatsRoutes } from './routes/stats.js';
import { createLogRoutes } from './routes/logs.js';
import { createStatusRoutes } from './routes/status.js';
import { clearReadyCache, forgetDeadSources } from './play/index.js';
import { createSetupRoutes } from './routes/setup.js';
import { createUsenetProviderRoutes } from './routes/usenetProvider.js';
import { createTitleLookupRoutes } from './routes/titleLookups.js';
import { testTmdbKey, testTvdbKey } from './lookups/keyTests.js';
import { clearTvdbToken } from './idResolver.js';
import { getSetupState, markSetupStarted, markSetupFinished } from './setup/setupState.js';
import { tryIt } from './setup/tryIt.js';
import { checkSource, isHealthy } from './play/playTimeCheck.js';
import { createInstallRoutes } from './routes/install.js';
import { testUsenetLogin } from './health/usenetLoginTest.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { getRouter } = addonSDK;
const PORT = process.env.PORT || 1337;

// TLS certificate checks for NNTP follow the current setting (finding 7).
bindVerifyTlsCertificates(() => config.healthChecks?.verifyTlsCertificates !== false);

const app = express();
app.set('trust proxy', 1);

// Middleware
app.use(cors());
// A save from an old settings page can still carry its regex and SEL rules (deleted, #336: dropped on save), which can
// exceed Express's default 100 KB. 5 MB is headroom while still a hard cap against pathological payloads.
app.use(express.json({ limit: '5mb' }));
// Serve static files — hashed assets get long cache, non-hashed files (sw.js, index.html) get no-cache
const staticMiddleware = express.static('ui/dist', {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('sw.js') || filePath.endsWith('registerSW.js') || filePath.endsWith('manifest.webmanifest')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
});
app.use(staticMiddleware);
app.use('/stremio', staticMiddleware);

// Health check (public — used by Docker HEALTHCHECK)
app.get('/health', (req, res) => {
  const animeDb = getDatabaseStatus();
  res.json({
    status: 'ok',
    indexers: config.indexers.length,
    syncedIndexers: (config.syncedIndexers || []).length,
    easynewsEnabled: config.easynewsEnabled ?? false,
    animeDbLoaded: animeDb.loaded,
    animeDbLastRefresh: animeDb.lastRefresh,
    animeDbMappings: animeDb.totalMappings,
    version: APP_VERSION,
  });
});

// --- Auth endpoints (public, no auth required) ---
// Mounted at /api so routes are /api/auth/status, /api/auth/setup, /api/auth/login, /api/favicon
app.use('/api', createAuthRoutes({
  config,
  hasAnyUsers,
  createUser,
  authenticateUser,
  generateToken,
  verifyToken,
  getUserById,
  onFirstUserCreated: markSetupStarted,
}));

// --- Auth middleware for all remaining /api/* routes ---
app.use('/api', requireAuth);

// --- Change the password (protected; the Account page) ---
app.use('/api', createPasswordRoute({ changePassword, generateToken }));

// --- Manifest management (protected) ---
app.use('/api/manifests', createManifestRoutes({
  getManifests,
  createManifest,
  updateManifest,
  regenerateManifest,
  deleteManifest,
}));

// --- Protected API routes ---

// Shared stream deps (used by both API routes and key-protected stream proxy)
const playDeps = {
  config,
  handleStream,
  isStreamCached,
};

// The Indexers page's calls (#330) first: their paths are not indexer names.
app.use('/api/indexers', createIndexerTableRoutes({ proxyFetch }));
app.use('/api/indexers', createIndexerRoutes({
  config,
  getIndexers,
  addIndexer,
  updateIndexer,
  deleteIndexer,
  reorderIndexers,
  fetchIndexerCaps,
  proxyFetch,
}));

app.use('/api', createIntegrationRoutes({
  config,
  updateSettings,
  reorderSyncedIndexers,
}));

app.use('/api', createSettingsRoutes({
  config,
  updateSettings,
  testProxyConnection,
  clearSearchCache,
}));

app.use('/api/play', createPlayApiRoutes(playDeps));

app.use('/api/health-check', createHealthCheckRoutes({
  getProviders,
  addProvider,
  updateProvider,
  deleteProvider,
  reorderProviders,
  onProvidersChanged: ensureBuiltInAltmount,
}));

app.use('/api/usenet', createUsenetProviderRoutes({
  getProviders,
  addProvider,
  updateProvider,
  testLogin: testUsenetLogin,
  onProviderSaved: ensureBuiltInAltmount,
  getVerifyTlsCertificates: () => config.healthChecks?.verifyTlsCertificates !== false,
  setVerifyTlsCertificates: on => {
    configData.healthChecks = { providers: [], ...configData.healthChecks, verifyTlsCertificates: on };
    saveConfigFile(configData);
  },
  altmount: async () => {
    const s = await getActiveBackend().status();
    return { builtIn: isAltmountBuiltIn(), setupError: builtInAltmountError(), ok: s.ok, httpStatus: s.httpStatus, message: s.message };
  },
}));

app.use('/api/setup', createSetupRoutes({
  getSetupState: () => getSetupState(hasAnyUsers()),
  tryIt: () => tryIt({ find: findSources, check: checkSource, isHealthy }),
  finish: markSetupFinished,
}));

app.use('/api/install', createInstallRoutes({ manifestKeyOf: (userId) => getManifests(userId)[0]?.id }));

app.use('/api/search-config', createExternalApiRoutes());

app.use('/api/lookups', createTitleLookupRoutes({
  getSearchConfig: () => config.searchConfig ?? {},
  saveSearchConfig: (keys) => {
    updateSettings({ searchConfig: { ...config.searchConfig, ...keys } });
    // A new PIN with the same key needs a new login too.
    if ('tvdbPin' in keys) clearTvdbToken();
  },
  testTmdb: testTmdbKey,
  testTvdb: testTvdbKey,
}));

app.use('/api/stats', createStatsRoutes({
  getAllStats,
  getIndexerStats,
  resetIndexerStats,
  resetAllStats,
}));

app.use('/api/logs', createLogRoutes({
  getLogBuffer,
  subscribeToLogs,
}));

// The Status page (#329): Clear cache forgets saved searches and remembered Sources (ready and dead); settings stay.
app.use('/api/status', createStatusRoutes({
  version: APP_VERSION,
  clearCache: () => ({ searches: clearSearchCache(), sources: clearReadyCache() + forgetDeadSources() }),
}));

// --- The settings app's pages (#324): each page address answers with the app, ahead of the manifest-key routes ---
const sendUiPage = (file: string) => (_req: express.Request, res: express.Response) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, '..', 'ui', 'dist', file));
};
app.get(UI_PAGE_PATH, sendUiPage('index.html'));
app.get(OLD_UI_PATH, sendUiPage('old/index.html'));

// --- Key-protected proxy routes (no JWT auth, validated by manifest key) ---
// Mounted at both /:manifestKey/ (legacy) and /stremio/:manifestKey/ (recommended for reverse proxy setups)

const easynewsRoutes = createEasynewsProxyRoutes({ config });
const playRoutes = createPlayStreamRoutes(playDeps);
const stremioRouter = express.Router({ mergeParams: false });
// Serve manifest with absolute logo URL (Stremio doesn't resolve relative paths correctly)
stremioRouter.get('/manifest.json', (req, res) => {
  const baseUrl = requestContext.getStore()?.baseUrl || resolveBaseUrl(req);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ ...addonManifest, logo: `${baseUrl}/pwa-512x512.png` }));
});
stremioRouter.use(getRouter(addon));

const contextMiddleware = (pathPrefix: string) => (req: express.Request, _res: express.Response, next: express.NextFunction) => {
  requestContext.run({ manifestKey: req.params.manifestKey, baseUrl: resolveBaseUrl(req), pathPrefix }, () => next());
};

// /stremio/ prefixed routes (recommended for new installations and reverse proxy setups)
// Must be mounted BEFORE root-level routes so /stremio/:manifestKey matches before /:manifestKey captures "stremio"
app.use('/stremio/:manifestKey/easynews', validateManifestKey, easynewsRoutes);
app.use('/stremio/:manifestKey/play', validateManifestKey, playRoutes);
app.use('/stremio/:manifestKey', validateManifestKey, contextMiddleware('/stremio'), stremioRouter);

// Root-level routes (legacy, still works for existing installations)
app.use('/:manifestKey/easynews', validateManifestKey, easynewsRoutes);
app.use('/:manifestKey/play', validateManifestKey, playRoutes);
app.use('/:manifestKey', validateManifestKey, contextMiddleware(''), stremioRouter);

// SPA fallback — serve index.html for all non-API, non-asset routes
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(__dirname, '..', 'ui', 'dist', 'index.html'));
});

// Start server
// Clean up orphaned segment cache file from previous versions
import fs from 'fs';
try { fs.unlinkSync(path.join(__dirname, '..', 'config', 'segment-cache.json')); } catch {}

// Graceful shutdown — persist caches before exit
process.on('SIGTERM', () => {
  console.log('[shutdown] SIGTERM received, saving caches...');
  stopDailyRefresh();
  saveCacheToDisk();
  process.exit(0);
});
process.on('SIGINT', () => {
  console.log('[shutdown] SIGINT received, saving caches...');
  stopDailyRefresh();
  saveCacheToDisk();
  process.exit(0);
});

// Async startup: load anime databases, then start listening
(async () => {
  try {
    await initAnimeDatabase();
    startDailyRefresh();
  } catch (err) {
    console.error('⚠️  Anime database initialization failed (addon will still work for IMDB IDs):', (err as Error).message);
  }

  // One-time best-effort migration. Fire-and-forget so it never blocks
  // listening; gated internally by a config version flag.
  runStaleIndexerStatsCleanup().catch(err =>
    console.error('Stale indexer stats cleanup error:', err)
  );

  // The built-in AltMount (#325, ADR 0011): set up through its API, tried again until it answers.
  startBuiltInAltmountSetup();

  // Each enabled Newznab indexer with no caps saved has them fetched now (#297), so the first search need not wait.
  prefetchIndexerCaps().catch(err => console.error('Indexer caps fetch error:', err));

  app.listen(PORT, () => {
    console.log(`\n\u{1F680} Usenet Ultimate is running!\n`);
    console.log(`\u{1F3A8} Configuration UI: http://localhost:${PORT}`);
    console.log(`\u{1F4CB} Configured indexers: ${config.indexers.length} Newznab, ${(config.syncedIndexers || []).length} synced${config.easynewsEnabled ? ', EasyNews enabled' : ''}`);
    console.log(`\u{1F512} Auth: ${hasAnyUsers() ? 'Configured' : 'Setup required (first run)'}\n`);

    const totalSources = config.indexers.length + (config.syncedIndexers || []).length + (config.easynewsEnabled ? 1 : 0);
    if (totalSources === 0) {
      console.warn('\u26A0\uFE0F  No indexers configured! Please add indexers via the UI or configure Prowlarr/NZBHydra/EasyNews\n');
    }

  });
})();
