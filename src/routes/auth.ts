/**
 * Auth routes — /api/auth/*
 *
 * Public endpoints (no auth middleware):
 *   GET  /api/auth/status — Check auth state (setup_required, login_required, authenticated)
 *   POST /api/auth/setup  — Create first user account
 *   POST /api/auth/login  — Authenticate and receive JWT
 *   GET  /api/favicon      — Proxy external favicons (loaded by <img> tags, can't send JWT)
 *
 * Protected (mounted after requireAuth), createPasswordRoute:
 *   POST /api/account/password — Change the signed-in user's password (the Account page, #338)
 */

import { Router } from 'express';
import type { Config, User, Manifest } from '../types.js';
import { MIN_PASSWORD_LENGTH } from '../auth/auth.js';
import { userAgent } from '../userAgent.js';

interface AuthDeps {
  config: Config;
  hasAnyUsers: () => boolean;
  createUser: (username: string, password: string) => Promise<User>;
  authenticateUser: (username: string, password: string) => Promise<User | null>;
  generateToken: (user: User) => string;
  verifyToken: (token: string) => { userId: string; username: string } | null;
  getUserById: (id: string) => User | null;
  /** After a fresh install's first login is made: first-time setup has begun (#326). */
  onFirstUserCreated?: () => void;
}

export function createAuthRoutes(deps: AuthDeps): Router {
  const router = Router();
  const { config, hasAnyUsers, createUser, authenticateUser, generateToken, verifyToken, getUserById } = deps;

  router.get('/auth/status', (req, res) => {
    if (!hasAnyUsers()) {
      return res.json({ status: 'setup_required' });
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    if (!token) {
      return res.json({ status: 'login_required' });
    }

    const payload = verifyToken(token);
    if (!payload) {
      return res.json({ status: 'login_required' });
    }

    const user = getUserById(payload.userId);
    if (!user) {
      return res.json({ status: 'login_required' });
    }

    res.json({ status: 'authenticated', username: user.username, manifests: user.manifests });
  });

  router.post('/auth/setup', async (req, res) => {
    if (hasAnyUsers()) {
      return res.status(403).json({ error: 'Setup already completed. Use login instead.' });
    }

    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    try {
      const user = await createUser(username, password);
      deps.onFirstUserCreated?.();
      const token = generateToken(user);
      res.json({ token, username: user.username, manifests: user.manifests });
    } catch (error) {
      res.status(400).json({ error: (error as Error).message });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
      }

      const user = await authenticateUser(username, password);
      if (!user) {
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      const token = generateToken(user);
      res.json({ token, username: user.username, manifests: user.manifests });
    } catch (error) {
      res.status(500).json({ error: 'Login failed' });
    }
  });

  // Favicon proxy endpoint — public (no auth), loaded by <img> tags which can't send JWT
  router.get('/favicon', async (req, res) => {
    try {
      const url = req.query.url as string;
      if (!url) {
        return res.status(400).json({ error: 'URL parameter required' });
      }

      // SSRF protection: only allow https URLs and block private/internal hosts
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return res.status(400).json({ error: 'Invalid URL' });
      }
      if (parsed.protocol !== 'https:') {
        return res.status(400).json({ error: 'Only HTTPS URLs are allowed' });
      }
      const hostname = parsed.hostname.toLowerCase();
      if (hostname === 'localhost' || hostname.startsWith('127.') || hostname.startsWith('10.')
        || hostname.startsWith('192.168.') || hostname === '169.254.169.254'
        || hostname.startsWith('0.') || hostname === '[::1]'
        || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)) {
        return res.status(400).json({ error: 'Private/internal URLs are not allowed' });
      }

      const ua = userAgent();
      const headers = { 'User-Agent': ua };
      const response = await fetch(url, { headers, redirect: 'follow' });
      if (!response.ok) {
        return res.status(response.status).json({ error: 'Failed to fetch favicon' });
      }

      const buffer = await response.arrayBuffer();
      const contentType = response.headers.get('content-type') || 'image/x-icon';

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
      res.send(Buffer.from(buffer));
    } catch (error) {
      res.status(500).json({ error: 'Failed to proxy favicon' });
    }
  });

  return router;
}

interface PasswordDeps {
  changePassword: (userId: string, currentPassword: string, newPassword: string) => Promise<User | null>;
  generateToken: (user: User) => string;
}

/**
 * POST /api/account/password { currentPassword, newPassword }: checks the current password, changes it, and answers with a
 * new token for this session (tokens from before the change stop working). Errors say in words what to do.
 */
export function createPasswordRoute(deps: PasswordDeps): Router {
  const router = Router();
  router.post('/account/password', async (req, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || !currentPassword || typeof newPassword !== 'string') {
      return res.status(400).json({ error: 'Not changed: enter your current password and a new one.' });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Not changed: the new password needs at least ${MIN_PASSWORD_LENGTH} characters.` });
    }
    try {
      const user = await deps.changePassword((req as any).user.userId, currentPassword, newPassword);
      if (!user) return res.status(403).json({ error: 'Not changed: the current password is wrong.' });
      res.json({ token: deps.generateToken(user), username: user.username });
    } catch {
      res.status(500).json({ error: 'Not changed: KaijuFlow could not save the new password. Try again.' });
    }
  });
  return router;
}
