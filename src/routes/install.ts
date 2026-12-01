/**
 * Install routes — /api/install/* (#328), behind the login.
 *   GET /api/install/link — the manifest link a player on another device adds, and the address it was built from
 *     { url, address, from: 'base-url' | 'browser' | 'lan' }, or { url: null, why } when no address other devices
 *     reach is known (src/setup/installAddress.ts).
 */

import { Router, type Request } from 'express';
import os from 'node:os';
import { installAddress, runsInContainer } from '../setup/installAddress.js';

export function createInstallRoutes(deps: { manifestKeyOf: (userId: string) => string | undefined }): Router {
  const router = Router();
  router.get('/link', (req: Request, res) => {
    const key = deps.manifestKeyOf((req as any).user?.userId);
    if (!key) {
      res.json({ url: null, why: 'This login has no install key. Sign out and in again, then reload this page.' });
      return;
    }
    const a = installAddress({
      baseUrl: process.env.BASE_URL,
      requestHost: req.get('host'),
      protocol: req.protocol,
      port: Number(process.env.PORT) || 1337,
      interfaces: os.networkInterfaces(),
      inContainer: runsInContainer(),
    });
    if (a.base === null) {
      res.json({ url: null, why: a.why });
      return;
    }
    res.json({ url: `${a.base}/stremio/${key}/manifest.json`, address: a.base, from: a.from });
  });
  return router;
}
