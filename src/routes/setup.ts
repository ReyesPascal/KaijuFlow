/**
 * Setup routes — /api/setup/* (#326, #328), behind the login.
 *   GET  /api/setup/state  — which setup parts have passed, whether Install is unlocked, and the step setup goes on at;
 *     with `desktopSleepsWhenPluggedIn`, whether the install found the laptop sleeps by itself when plugged in (#569)
 *   POST /api/setup/try    — Try it: search a well-known title and check the top Source; the result in words
 *   POST /api/setup/finish — setup's last step: marks setup finished (409 while Install is locked)
 */

import { Router } from 'express';
import type { SetupState } from '../setup/setupState.js';
import type { TryResult } from '../setup/tryIt.js';

export function createSetupRoutes(deps: {
  getSetupState: () => SetupState;
  tryIt: () => Promise<TryResult>;
  finish: () => void;
  /** The install's check of the desktop's sleep setting, from the Installer's helper's file (false without it). */
  desktopSleepsWhenPluggedIn: () => boolean;
}): Router {
  const router = Router();
  router.get('/state', (_req, res) => {
    res.json({ ...deps.getSetupState(), desktopSleepsWhenPluggedIn: deps.desktopSleepsWhenPluggedIn() });
  });

  // One Try at a time: a second ask while one runs (a reload, a double click) gets the same answer.
  let running: Promise<TryResult> | null = null;
  router.post('/try', async (_req, res) => {
    if (!deps.getSetupState().installUnlocked) {
      res.status(409).json({ message: 'Try it opens when the Usenet provider, the TMDB key and an indexer have passed.' });
      return;
    }
    running ??= deps.tryIt().finally(() => { running = null; });
    res.json(await running);
  });

  router.post('/finish', (_req, res) => {
    if (!deps.getSetupState().installUnlocked) {
      res.status(409).json({ message: 'Setup can finish once the Usenet provider, the TMDB key and an indexer have passed.' });
      return;
    }
    deps.finish();
    res.json(deps.getSetupState());
  });
  return router;
}
