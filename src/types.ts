/** 
* Stremio Addon Stream Response Types
* Defines the structure of streams and metadata returned by the addon
* Matches:
*     Stremio Addon Spec:
*       Main SDK: https://github.com/Stremio/stremio-addon-sdk
*       API Documentation: https://github.com/Stremio/stremio-addon-sdk/blob/master/docs/api/README.md
*       Stream Response Format: The SDK defines the Stream interface we're using
*       Manifest Spec: Defines addon capabilities (resources, types, catalogs)
*
*      Newznab API Format:
*       API Specification: https://github.com/nZEDb/nZEDb/blob/develop/docs/newznab_api_specification.txt
*       Key points:
*           Returns RSS 2.0 XML with <newznab:attr> extensions
*           Supports searches by IMDB ID, season/episode
*           Returns NZB download links in <link> or <enclosure> tags
*           Standard categories: 2000 = Movies, 5000 = TV
* 
*      Stream matches Stremio's expected format
*      NZBSearchResult matches what Newznab returns in RSS XML
*/

// Stremio Stream - what we return to Stremio
export interface Stream {
  name?: string;           // Addon name shown in stream list
  title?: string;          // Stream description (quality, size, etc)
  url?: string;            // Direct video URL (we won't use this)
  externalUrl?: string;    // NZB download link (what we'll use!)
  infoHash?: string;       // For torrents (not needed for us)
  behaviorHints?: {
    notWebReady?: boolean; // True = can't play in browser
    bingeGroup?: string;   // Groups streams for Stremio auto-play/binge watching
  };
}


// Usenet Indexer Configuration
export interface UsenetIndexer {
  name: string;      // Display name (e.g., "My Indexer")
  url: string;       // Newznab API URL
  apiKey: string;    // Your API key
  enabled: boolean;  // Can turn indexers on/off
  website?: string;  // Website URL for getting API key
  logo?: string;     // Logo/favicon URL
  caps?: IndexerCaps;  // Discovered capabilities from ?t=caps: the IDs Kaiju Search asks it by (#285)
  pagination?: boolean; // Enable paginated search (default false)
  maxPages?: number;    // Max extra pages to fetch when pagination enabled (1-10, default 3)
  timeoutEnabled?: boolean; // Enable request timeout (default true)
  timeout?: number;         // Request timeout in seconds, 0.5s steps (1-120, default 8)
}

// Discovered indexer capabilities from Newznab ?t=caps endpoint
export interface IndexerCaps {
  version?: number;              // CAPS_VERSION once read by the reader that tells unknown from not available (capsMigration.ts)
  movieSearchParams?: string[];  // e.g. ['q', 'imdbid', 'tmdbid']; [] when not available; undefined when unknown
  tvSearchParams?: string[];     // e.g. ['q', 'tvdbid', 'imdbid', 'season', 'ep']; the same
}

// Default timeout for indexer search requests (seconds). 15s balances
// responsiveness on fast networks with headroom for slower indexers;
// users can raise the per-indexer value (max 45s) or the top-level
// Prowlarr/NZBHydra/EasyNews override.
export const DEFAULT_INDEXER_TIMEOUT_SECONDS = 15;

// Raw result origin discriminator.
export type ResultOrigin = 'indexer' | 'easynews';

// Shape used by dedup, sort, score, and stream-builder. Indexer/EasyNews searchers
// return loosely-typed objects today; this interface documents the contract.
export interface RawResult {
  origin: ResultOrigin;
  title: string;
  link: string;          // dedup key — see src/addon/dedup.ts
  nzbUrl: string;        // same as link
  size: number;
  indexerName: string;
  pubDate?: string;
  quality?: string;
  codec?: string;
  source?: string;
  audioTag?: string;
  visualTag?: string;
  edition?: string;
  releaseGroup?: string;
  language?: string;
  isSeasonPack?: boolean;
  duration?: string;
  easynewsMeta?: any;
}

// The title lookups' keys. The search switches that sat beside them are fixed (config/searchSwitches.ts, #335).
export interface SearchConfig {
  tmdbApiKey?: string;
  tvdbApiKey?: string;
  /** The PIN of a TVDB subscriber ("user-supported") key, sent with the login when set (#327). */
  tvdbPin?: string;
}

// Our app configuration
export interface Config {
  addonEnabled: boolean;
  /** The dev switch (#280): diagnostic lines and fields, for the owner's test copies only; off in a release. */
  devDiagnostics: boolean;
  indexers: UsenetIndexer[];
  indexManager: 'newznab' | 'prowlarr' | 'nzbhydra';
  proxyMode?: 'disabled' | 'http';  // Proxy mode for indexer requests
  proxyUrl?: string;           // HTTP proxy URL (e.g. http://localhost:8888)
  proxyIndexers?: Record<string, boolean>;  // Per-indexer proxy toggle
  searchConfig?: SearchConfig; // The title lookups' keys
  cardOrder?: string[];        // Dashboard card order
  filters?: FilterConfig;       // Sorting and filtering options (default/fallback)
  healthChecks?: HealthCheckConfig; // Health check settings for NZB verification
  ultimateFallback?: UltimateFallbackConfig; // Ultimate-Fallback: combined fallback + health checking
  autoPlay?: AutoPlayConfig;   // Auto-play / binge group settings
  streamDisplayConfig?: StreamDisplayConfig; // Stream display customization
  syncedIndexers?: SyncedIndexer[]; // Indexers synced from Prowlarr or NZBHydra
  prowlarrUrl?: string;
  prowlarrApiKey?: string;
  // Accessor applies defaults — always defined at runtime even when absent from config.json.
  prowlarrTimeoutEnabled: boolean;
  prowlarrTimeout: number;
  nzbhydraUrl?: string;
  nzbhydraApiKey?: string;
  nzbhydraUsername?: string;
  nzbhydraPassword?: string;
  // Accessor applies defaults — always defined at runtime.
  nzbhydraTimeoutEnabled: boolean;
  nzbhydraTimeout: number;
  altmountUrl?: string;
  altmountApiKey?: string;
  altmountCategory: string;                   // Accessor default 'kaijuflow'
  altmountPrepareTimeout: number;             // Seconds, accessor default 300; env only (ALTMOUNT_PREPARE_TIMEOUT, #332)
  easynewsEnabled?: boolean;
  easynewsUsername?: string;
  easynewsPassword?: string;
  easynewsPagination?: boolean;  // Enable paginated search (default false)
  easynewsMaxPages?: number;     // Additional pages when pagination enabled (1-10, default 3)
  // Accessor applies defaults — always defined at runtime.
  easynewsTimeoutEnabled: boolean;
  easynewsTimeout: number;
  easynewsMode?: 'ddl' | 'nzb'; // DDL = direct download/stream, NZB = send to download client
  easynewsHealthCheck?: boolean; // Include EasyNews NZB results in health checks (default true)
  searchTimeoutOverride?: number; // SEARCH_TIMEOUT env var override (seconds, 1-120)
}

// Auto-play / binge group configuration
export type AutoPlayMethod = 'matchingFile' | 'matchingIndex' | 'firstFile';
export type AutoPlayAttribute = 'resolution' | 'quality' | 'encode' | 'visualTag' | 'audioTag' | 'releaseGroup' | 'indexer' | 'edition';

export interface AutoPlayConfig {
  enabled: boolean;
  method: AutoPlayMethod;
  attributes: AutoPlayAttribute[];
}

// Stream display customization config
export interface StreamDisplayElement {
  id: string;                    // Stable identifier: 'resolution', 'quality', 'healthBadge', etc.
  label: string;                 // Human-readable name: "Resolution", "Quality", etc.
  enabled: boolean;              // Whether this element is shown
  prefix: string;                // Emoji/text prefix, e.g. "💾", "⚙️", "🎨"
}

export interface StreamDisplayLineGroup {
  id: string;                    // Unique group id
  elementIds: string[];          // Element IDs in this group, rendered left-to-right
  indent: boolean;               // Whether to indent the line with "  " prefix
}

export interface StreamDisplayConfig {
  nameElements: string[];        // Ordered list of element IDs for the `name` column
  elements: Record<string, StreamDisplayElement>; // All element definitions
  seasonPackPrefix: string;      // Prefix for season pack title lines (default "📦")
  regularPrefix: string;         // Prefix for regular title lines (default "▸")
  lineGroups: StreamDisplayLineGroup[]; // Groups of elements that share a line in the title
  cleanTitles: boolean;          // true = parsed clean title, false = raw release title
}

// Sorting and filtering configuration
// The Results settings (#336): one set for movies and TV, kept under these old names (src/config/resultsSettings.ts).
export interface FilterConfig {
  sortOrder: string[];                       // What to prefer, in order: 'quality' (resolution), 'videoTag' (source), 'size', 'visualTag' (HDR), 'audioTag' (audio)
  enabledPriorities?: {
    resolution?: Record<string, boolean>;    // A resolution set to false is hidden
  };
  maxStreamsPerResolution?: number;          // Entries per resolution (undefined = no limit)
}

// Usenet provider for health checking
export interface UsenetProvider {
  id: string;                    // UUID for stable identity
  name: string;                  // Display name (e.g., "Eweka", "UsenetExpress")
  host: string;                  // Usenet provider hostname
  port: number;                  // Usenet provider port (typically 119 or 563)
  useTLS: boolean;               // Use SSL/TLS for secure connection
  username: string;              // Usenet account username
  password: string;              // Usenet account password
  enabled: boolean;              // Can turn providers on/off
  type: 'pool' | 'backup';      // Pool = primary, Backup = fallback for missing articles
  connections?: number;          // Connections the account allows; the built-in AltMount gets them (#325)
}

// Health check configuration for verifying NZB availability. The check runs when a
// Source is played (Play-time check); the list-time Smart and Fixed settings were deleted in #191.
export interface HealthCheckConfig {
  providers: UsenetProvider[];   // Usenet providers for article checking
  maxTotalConnections: number;   // Total Usenet connections health checks may hold at once, all checks and providers combined (finding 6)
  verifyTlsCertificates: boolean; // Reject NNTP servers with invalid TLS certificates (finding 7; default on)
}

// Ultimate-Fallback: combines retry-on-failure with Health Checking for fastest resolution
/** How the Play entry, the Head start and walking on play (always on since #332). Only `whenToResolve` and
 *  `healthCheckIndexers` are saved settings; the rest is env only, for the owner's tuning. */
export interface UltimateFallbackConfig {
  whenToResolve: 'on-results' | 'on-tile-selection';   // When to fire UF — on the list request (the Head start, default since #206) or on a press of Best
  candidateCount: number;              // Sources the Play-time check checks at once, top down (1-10, default 3; env only)
  waitTimes: { movies: number; tv: number; seasonPack: number };  // Backend prepare wait times (0-90s, 0 = wait forever; env only)
  healthCheckIndexers?: Record<string, boolean>;
}

// Device manifest — each represents a Stremio installation
export interface Manifest {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt?: string;
}

// User account for authentication
export interface User {
  id: string;
  username: string;
  passwordHash: string;
  manifestKey?: string;   // Legacy — kept for rollback compatibility
  manifests: Manifest[];
  createdAt: string;
  /** When the password last changed, in whole seconds (a JWT's `iat`): tokens issued before it no longer work (#338). */
  passwordChangedAt?: number;
}

// Persisted users data file structure
export interface UsersData {
  jwtSecret: string;
  users: User[];
}

// Synced indexer from Prowlarr or NZBHydra (distinct from manually-added UsenetIndexer)
export interface SyncedIndexer {
  id: string;                       // Prowlarr numeric ID (as string) or NZBHydra indexer name
  name: string;                     // Display name from remote service
  enabledForSearch: boolean;        // Include in searches
  capabilities?: IndexerCaps;       // The IDs Kaiju Search asks it by (#285)
  logo?: string;
  pagination?: boolean;             // Enable paginated search (default false)
  additionalPages?: number;         // Additional pages to fetch when pagination enabled (1-10, default 3)
}

// Prowlarr API search result shape
export interface ProwlarrSearchResult {
  title: string;
  downloadUrl: string;
  size: number;
  publishDate: string;
  indexer: string;
  indexerId: number;
  categories: { id: number; name: string }[];
  imdbId?: number;
  tmdbId?: number;
  tvdbId?: number;
}

// Raw search result from Newznab API
export interface NZBSearchResult {
  title: string;        // Release name
  link: string;         // NZB download URL
  size: number;         // Size in bytes
  pubDate: string;      // When it was posted
  category: string;     // Movie/TV category
  isSeasonPack?: boolean;           // True if this is a full-season download
  estimatedEpisodeSize?: number;    // Estimated per-episode size (pack size / episode count)
  attributes: {         // Extra metadata
    size?: string;
    grabs?: string;     // How many times downloaded
    files?: string;     // Number of files
  };
  duration?: number;                   // Duration in seconds (EasyNews, or from Newznab runtime attribute)
  searchExitIp?: string;               // Proxy exit IP at search time. Used by verifyProxyCircuit to detect search/grab IP mismatch. In-memory only, never persisted.
  easynewsMeta?: {      // EasyNews direct download metadata (only present for EasyNews results)
    hash: string;
    filename: string;
    ext: string;
    dlFarm: string;
    dlPort: string;
    downURL: string;
    sig?: string;        // Signature required for NZB download via dl-nzb API
  };
}