// What this does:
//   Shared TypeScript interfaces and types for the Usenet Ultimate UI

export interface Manifest {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface IndexerCaps {
  version?: number; // set once read by the reader that tells unknown from not available (src/config/capsMigration.ts)
  movieSearchParams?: string[]; // [] when not available (with version); undefined when unknown (asked by IMDb)
  tvSearchParams?: string[];
}

export interface Indexer {
  name: string;
  url: string;
  apiKey?: string;
  enabled: boolean;
  website?: string;
  logo?: string;
  caps?: IndexerCaps;
  pagination?: boolean;
  maxPages?: number;
  timeoutEnabled?: boolean;
  timeout?: number;
}

export interface SyncedIndexer {
  id: string;
  name: string;
  enabledForSearch: boolean;
  capabilities?: IndexerCaps;
  logo?: string;
  pagination?: boolean;
  additionalPages?: number;
}

export interface UsenetProvider {
  id: string;
  name: string;
  host: string;
  port: number;
  useTLS: boolean;
  username: string;
  password: string;
  enabled: boolean;
  type: 'pool' | 'backup';
}

export interface SearchConfig {
  tmdbApiKey?: string;
  tvdbApiKey?: string;
}

export interface Config {
  addonEnabled?: boolean;
  indexers: Indexer[];
  indexManager: 'newznab' | 'prowlarr' | 'nzbhydra';
  proxyMode?: 'disabled' | 'http';
  proxyUrl?: string;
  proxyIndexers?: Record<string, boolean>;
  searchConfig?: SearchConfig;
  useTextSearch?: boolean;
  cardOrder?: string[];
  healthChecks?: {
    providers: UsenetProvider[];
    maxTotalConnections?: number;
    verifyTlsCertificates?: boolean;
  };
  syncedIndexers?: SyncedIndexer[];
  prowlarrUrl?: string;
  prowlarrApiKey?: string;
  prowlarrTimeoutEnabled?: boolean;
  prowlarrTimeout?: number;
  nzbhydraUrl?: string;
  nzbhydraApiKey?: string;
  nzbhydraUsername?: string;
  nzbhydraPassword?: string;
  nzbhydraTimeoutEnabled?: boolean;
  nzbhydraTimeout?: number;
  altmountUrl?: string;
  altmountApiKey?: string;
  altmountCategory?: string;
  easynewsEnabled?: boolean;
  easynewsUsername?: string;
  easynewsPassword?: string;
  easynewsPagination?: boolean;
  easynewsMaxPages?: number;
  easynewsTimeoutEnabled?: boolean;
  easynewsTimeout?: number;
  easynewsMode?: 'ddl' | 'nzb';
  easynewsHealthCheck?: boolean;
}

export interface IndexerPreset {
  name: string;
  url: string;
  website: string;
  logo: string;
}

export type Tab = 'dashboard' | 'install';


export type OverlayType = 'indexManager' | 'streaming' | 'cache' | 'stats' | 'healthChecks' | 'proxy' | 'logs' | 'autoPlay' | null;

export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface HealthChecksState {
  providers: UsenetProvider[];
  maxTotalConnections: number;
  verifyTlsCertificates: boolean;
}

export interface AutoPlayState {
  enabled: boolean;
  method: string;
  attributes: string[];
}

export interface NewIndexerForm {
  name: string;
  url: string;
  apiKey: string;
  website: string;
  logo: string;
  caps: IndexerCaps | null;
  pagination: boolean;
  maxPages: number;
  timeoutEnabled: boolean;
  timeout: number;
}

export interface EditIndexerForm {
  name: string;
  url: string;
  apiKey: string;
  enabled: boolean;
  website: string;
  logo: string;
  caps: IndexerCaps | null;
  pagination: boolean;
  maxPages: number;
  timeoutEnabled: boolean;
  timeout: number;
}

export type ApiFetch = (url: string, options?: RequestInit) => Promise<Response>;

