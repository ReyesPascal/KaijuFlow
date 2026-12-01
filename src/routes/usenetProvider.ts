/**
 * The Usenet provider, entered once (#326) — /api/usenet/*, behind the login. Setup's Connect step and the Usenet page
 * use it.
 *   GET  /api/usenet/provider — KaijuFlow's provider as the form shows it (never the password), or null
 *   POST /api/usenet/provider — Save and test: logs in to the provider and, only when that works, saves it for the
 *                               Play-time check and writes it to the built-in AltMount. The result is said in words.
 *                               `verifyTlsCertificates` (the Usenet page's Advanced, #331), when sent, is tested and
 *                               saved with it; left out, the saved setting is used and kept.
 *   GET  /api/usenet/altmount — AltMount's state in words for the Usenet page's status line (#331).
 * KaijuFlow's provider is its first switched-on main provider; a save changes that one, or adds it when there is none.
 * A save with no password keeps the saved one, so the form never needs it back.
 */

import { Router } from 'express';
import type { UsenetProvider } from '../types.js';
import type { LoginResult, UsenetLogin } from '../health/usenetLoginTest.js';

interface UsenetProviderDeps {
  getProviders: () => UsenetProvider[];
  addProvider: (provider: Omit<UsenetProvider, 'id'>) => UsenetProvider;
  updateProvider: (id: string, updates: Partial<UsenetProvider>) => UsenetProvider;
  testLogin: (login: UsenetLogin) => Promise<LoginResult>;
  /** After a save: the built-in AltMount gets the provider. Resolves to its error in words, or ''. */
  onProviderSaved: () => Promise<string>;
  /** "Verify TLS certificates" (one setting for every provider connection, KaijuFlow's and AltMount's). */
  getVerifyTlsCertificates: () => boolean;
  setVerifyTlsCertificates: (on: boolean) => void;
  /** AltMount's state: whether KaijuFlow runs it, its last setup error, and whether it answers. */
  altmount: () => Promise<{ builtIn: boolean; setupError: string; ok: boolean; message: string }>;
}

/** What the form shows. */
export interface ProviderView {
  host: string; port: number; useTLS: boolean; username: string; connections: number | null; hasPassword: boolean;
  verifyTlsCertificates: boolean;
}

const view = (p: UsenetProvider, verifyTlsCertificates: boolean): ProviderView => ({
  host: p.host, port: p.port, useTLS: p.useTLS !== false, username: p.username ?? '',
  connections: p.connections ?? null, hasPassword: !!p.password, verifyTlsCertificates,
});

const wholeNumber = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max ? n : null;
};

export function createUsenetProviderRoutes(deps: UsenetProviderDeps): Router {
  const router = Router();
  const mainProvider = () => deps.getProviders().find(p => p.enabled && p.type !== 'backup' && !!p.host);

  router.get('/provider', (_req, res) => {
    const p = mainProvider();
    res.json({ provider: p ? view(p, deps.getVerifyTlsCertificates()) : null });
  });

  router.post('/provider', async (req, res) => {
    const body = req.body ?? {};
    const host = typeof body.host === 'string' ? body.host.trim() : '';
    const port = wholeNumber(body.port, 1, 65535);
    const connections = wholeNumber(body.connections, 1, 1000);
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const useTLS = body.useTLS !== false;
    const verifyTlsCertificates = typeof body.verifyTlsCertificates === 'boolean' ? body.verifyTlsCertificates : deps.getVerifyTlsCertificates();
    const refuse = (message: string) => res.status(400).json({ ok: false, message });
    if (!host) return refuse('Enter the server address from your provider\'s welcome email.');
    if (port === null) return refuse('The port is a number from 1 to 65535 (usually 563 with TLS, 119 without).');
    if (connections === null) return refuse('Connections is a whole number from 1 to 1000: how many your plan allows.');

    const existing = mainProvider();
    let password = typeof body.password === 'string' ? body.password : '';
    if (!password && existing && existing.host === host && existing.username === username) password = existing.password;
    if (username && !password) return refuse('Enter the password for this account.');

    const tested = await deps.testLogin({ host, port, useTLS, username, password, verifyTlsCertificates });
    if (!tested.ok) return res.status(422).json({ ok: false, message: tested.message });

    const fields = { host, port, useTLS, username, password, connections };
    const saved = existing
      ? deps.updateProvider(existing.id, fields)
      : deps.addProvider({ name: host, ...fields, enabled: true, type: 'pool' });
    if (verifyTlsCertificates !== deps.getVerifyTlsCertificates()) deps.setVerifyTlsCertificates(verifyTlsCertificates);
    const altmountError = await deps.onProviderSaved();
    res.json({
      ok: true,
      message: `${tested.message}, ${connections} connections allowed`,
      ...(altmountError ? { warning: `Saved in KaijuFlow, but the built-in AltMount didn't take it: ${altmountError}` } : {}),
      provider: view(saved, verifyTlsCertificates),
    });
  });

  router.get('/altmount', async (_req, res) => {
    const a = await deps.altmount();
    if (a.builtIn && a.setupError) return res.json({ ok: false, state: 'Not set up', detail: `KaijuFlow couldn't set up the built-in AltMount: ${a.setupError}` });
    if (!a.ok) return res.json({ ok: false, state: 'Not answering', detail: a.message });
    res.json({ ok: true, state: a.builtIn ? 'Connected, built in' : 'Connected' });
  });

  return router;
}
