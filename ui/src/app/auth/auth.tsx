// Who is looking (#326): KaijuFlow's own word on it (/api/auth/status): no login made yet (a fresh install), a login
// that isn't signed in, or signed in. Setup and every page that reads settings ask here first.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, onSignedOut, setToken } from '@/lib/api';

export type AuthStatus = 'loading' | 'setup_required' | 'login_required' | 'authenticated' | 'unreachable';

interface Auth {
  status: AuthStatus;
  /** A login was made or signed in: keep its token. */
  signedIn: (token: string) => void;
}

const Ctx = createContext<Auth>({ status: 'loading', signedIn: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const ask = useCallback(async () => {
    const r = await api<{ status?: AuthStatus }>('/api/auth/status');
    const s = r.body?.status;
    setStatus(s === 'setup_required' || s === 'login_required' || s === 'authenticated' ? s : 'unreachable');
  }, []);
  useEffect(() => {
    void ask();
    return onSignedOut(() => setStatus('login_required'));
  }, [ask]);
  const signedIn = useCallback((token: string) => {
    setToken(token);
    setStatus('authenticated');
  }, []);
  return <Ctx.Provider value={{ status, signedIn }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
