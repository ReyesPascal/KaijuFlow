// What this does:
//   Constants and static data used across the UI

import type { StreamDisplayConfig, MockStreamData } from '../types';

// Mirrors DEFAULT_INDEXER_TIMEOUT_SECONDS in src/types.ts. Keep in sync.
export const DEFAULT_INDEXER_TIMEOUT_SECONDS = 15;

export const MAX_TITLE_ROWS = 8;

export const DEFAULT_STREAM_DISPLAY: StreamDisplayConfig = {
  nameElements: ['healthBadge', 'resolution', 'quality'],
  seasonPackPrefix: '📦',
  regularPrefix: '🎬',
  elements: {
    resolution:      { id: 'resolution',      label: 'Resolution',       enabled: true,  prefix: ''    },
    quality:         { id: 'quality',          label: 'Quality/Source',   enabled: true,  prefix: ''    },
    healthBadge:     { id: 'healthBadge',      label: 'Health Badge',     enabled: true,  prefix: ''    },
    cleanTitle:      { id: 'cleanTitle',       label: 'Release Title',    enabled: true,  prefix: ''    },
    size:            { id: 'size',             label: 'File Size',        enabled: true,  prefix: '💾'  },
    codec:           { id: 'codec',            label: 'Codec/Encode',     enabled: true,  prefix: '⚙️'  },
    visualTag:       { id: 'visualTag',        label: 'Visual Tag (HDR)', enabled: true,  prefix: '🎨'  },
    audioTag:        { id: 'audioTag',         label: 'Audio Tag',        enabled: true,  prefix: '🔊'  },
    releaseGroup:    { id: 'releaseGroup',     label: 'Release Group',    enabled: true,  prefix: '🏴‍☠️' },
    indexer:         { id: 'indexer',           label: 'Indexer',          enabled: true,  prefix: '🗂️'  },
    healthProviders: { id: 'healthProviders',  label: 'Health Providers', enabled: true,  prefix: '📡'  },
    edition:         { id: 'edition',          label: 'Edition',          enabled: true,  prefix: '🏷️'  },
    language:        { id: 'language',          label: 'Language',         enabled: true,  prefix: '🗣️'  },
    age:             { id: 'age',              label: 'Post Age',         enabled: true,  prefix: '📅'  },
    bitrate:         { id: 'bitrate',          label: 'Bitrate',          enabled: false, prefix: '📊'  },
  },
  lineGroups: [
    { id: 'title-line',   elementIds: ['cleanTitle'],                   indent: false },
    { id: 'size-line',    elementIds: ['edition', 'language'],          indent: true  },
    { id: 'tag-line',     elementIds: ['codec', 'size'],               indent: true  },
    { id: 'edition-line', elementIds: ['visualTag', 'audioTag'],       indent: true  },
    { id: 'meta-line',    elementIds: ['releaseGroup', 'indexer', 'age'], indent: true  },
    { id: 'health-line',  elementIds: ['healthProviders'],             indent: true  },
    { id: 'row-7',        elementIds: ['bitrate'],                     indent: true  },
    { id: 'row-8',        elementIds: [],                              indent: true  },
  ],
  cleanTitles: true,
};

export const MOCK_STREAM_DATA: Record<string, MockStreamData> = {
  regular: {
    cleanTitle: 'Neon Horizon',
    rawTitle: 'Neon.Horizon.2025.Remastered.2160p.BluRay.REMUX.HEVC.HDR10+.DTS-HD.MA-GALAXY',
    resolution: '4K',
    quality: 'BluRay REMUX',
    encode: 'hevc',
    size: '54.2 GB',
    displaySize: '54.2 GB',
    visualTag: 'HDR10+',
    audioTag: 'DTS Lossless',
    releaseGroup: 'GALAXY',
    indexer: 'Indexer A',
    healthBadge: '✅',
    healthProviders: 'Provider1 (3/3), Provider2 (3/3)',
    edition: 'Remastered',
    language: 'English',
    age: '2h',
    bitrate: '8.5 Mbps',
    isSeasonPack: false,
  },
  seasonPack: {
    cleanTitle: 'Signal Lost S01',
    rawTitle: 'Signal.Lost.S01.1080p.BluRay.AVC.DTS-HD.MA.5.1-ROVERS',
    resolution: '1080p',
    quality: 'BluRay',
    encode: 'avc',
    size: '45.8 GB',
    displaySize: '6.5 GB/ep (45.8 GB pack)',
    visualTag: 'SDR',
    audioTag: 'DTS Lossless',
    releaseGroup: 'ROVERS',
    indexer: 'Indexer B',
    healthBadge: '✅',
    healthProviders: 'Provider1 (3/3)',
    edition: 'Standard',
    language: 'English',
    age: '3d',
    bitrate: '6.2 Mbps',
    isSeasonPack: true,
  },
  minimal: {
    cleanTitle: 'Quiet Valley',
    rawTitle: 'Quiet.Valley.2024.720p.WEBRip.x264-DRIFT',
    resolution: '720p',
    quality: 'WEBRip',
    encode: 'Unknown',
    size: '1.2 GB',
    displaySize: '1.2 GB',
    visualTag: 'Unknown',
    audioTag: 'Unknown',
    releaseGroup: 'Unknown',
    indexer: 'Indexer C',
    healthBadge: '',
    healthProviders: '',
    edition: 'Standard',
    language: 'Unknown',
    age: '',
    bitrate: '',
    isSeasonPack: false,
  },
};

export const IP_REGEX = /\b(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\b/g;

// The list-time Smart and Fixed settings were deleted in #191: a Source is checked when it is played.
export const DEFAULT_HEALTH_CHECKS = {
  providers: [] as import('../types').UsenetProvider[],
  maxTotalConnections: 8,
  verifyTlsCertificates: true,
};

export const DEFAULT_CARD_ORDER = ['streaming', 'indexManager', 'proxy', 'ultimateFallback', 'healthChecks', 'autoPlay', 'streamDisplay', 'cache', 'status', 'stats', 'power'];

