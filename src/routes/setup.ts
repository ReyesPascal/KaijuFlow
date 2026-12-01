/**
 * Setup routes — /api/setup/* (#326), behind the login.
 *   GET /api/setup/state — which setup parts have passed, whether Install is unlocked, and the step setup goes on at
 */

import { Router } from 'express';
import type { SetupState } from '../setup/setupState.js';

export function createSetupRoutes(deps: { getSetupState: () => SetupState }): Router {
  const router = Router();
  router.get('/state', (_req, res) => {
    res.json(deps.getSetupState());
  });
  return router;
}
