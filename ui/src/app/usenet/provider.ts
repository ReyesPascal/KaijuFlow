// KaijuFlow's Usenet provider, entered once (#326): what the server keeps and how Save and test answers.
import { api } from '@/lib/api';

export interface ProviderView {
  host: string;
  port: number;
  useTLS: boolean;
  username: string;
  connections: number | null;
  hasPassword: boolean;
}

export interface ProviderInput {
  host: string;
  port: number;
  useTLS: boolean;
  username: string;
  /** Empty keeps the saved password. */
  password: string;
  connections: number;
}

export interface SaveReply {
  ok: boolean;
  message: string;
  warning?: string;
  provider?: ProviderView;
}

export async function loadProvider(): Promise<{ provider: ProviderView | null } | { error: string }> {
  const r = await api<{
    provider?: ProviderView | null;
    message?: string;
    error?: string;
  }>('/api/usenet/provider');
  if (r.status !== 200)
    return {
      error: r.body?.message ?? r.body?.error ?? `KaijuFlow answered ${r.status}.`,
    };
  return { provider: r.body.provider ?? null };
}

/** Save and test: logs in to the provider; saves (KaijuFlow and the built-in AltMount) only when that works. */
export async function saveProvider(input: ProviderInput): Promise<SaveReply> {
  const r = await api<Partial<SaveReply> & { error?: string }>('/api/usenet/provider', { method: 'POST', body: input });
  return {
    ok: r.status === 200 && r.body?.ok === true,
    message: r.body?.message ?? r.body?.error ?? `KaijuFlow answered ${r.status}.`,
    warning: r.body?.warning,
    provider: r.body?.provider,
  };
}
