// The sign-in this browser holds: the token the server gave at sign-in, kept under the same key the old app uses
// (`auth_token`, same origin), so a sign-in at /old/ carries over. Reads and writes never throw: with storage blocked
// the app is simply signed out.
import { useCallback, useEffect, useState } from 'react';

const KEY = 'auth_token';

function readToken(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function saveToken(token: string | null) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked: the sign-in lasts this page only */ }
}

/** A call to KaijuFlow's API with this browser's sign-in. */
export function api(path: string, init: RequestInit = {}) {
  const token = readToken();
  return fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
}

export type Session = { state: 'checking' } | { state: 'unreachable' } | { state: 'signed-out' } | { state: 'signed-in'; username: string };

/** Who is signed in, asked of the server (a token can expire or be ended by a password change). */
export function useSession() {
  const [session, setSession] = useState<Session>({ state: 'checking' });
  const refresh = useCallback(async () => {
    try {
      const j = await (await api('/api/auth/status')).json();
      setSession(j.status === 'authenticated' ? { state: 'signed-in', username: j.username } : { state: 'signed-out' });
    } catch {
      setSession({ state: 'unreachable' });
    }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  return { session, refresh };
}
