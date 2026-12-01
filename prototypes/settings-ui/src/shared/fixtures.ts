// PROTOTYPE, throwaway. One set of fake data shared by every direction, so they differ only in design.
// Wording follows GLOSSARY.md (Play entry, Source, Head start, Play-time check). No upstream names.
import type { Indexer, Play, Preset, StreamRow, ViewState } from './types';
import presetsJson from './indexerPresets.json';

export const presets: Preset[] = (presetsJson as Preset[]).filter((p) => p.name !== 'Custom');

export const version = { current: '0.9.0', available: '0.9.2', notes: 'Fixes a stuck play when an indexer is slow.' };

export const altmount = { state: 'ok' as const, message: 'Connected', version: 'v0.4.0', detail: 'Built in. KaijuFlow set it up.' };

export const provider = {
  host: 'news.example-provider.com', port: 563, tls: true, username: 'kaiju_viewer',
  connections: 50, kfConnections: 12,
  state: 'ok' as const, message: 'Connected, 50 connections allowed',
};

export const titleLookups = {
  tmdb: { state: 'ok' as const, message: 'Key works' },
  tvdb: { state: 'off' as const, message: 'Not set (optional: finds more TV releases)' },
};

export const headStart = { on: true, estimate: 'About 3 indexer downloads each time you open a title' };

export const indexers: Indexer[] = [
  { id: 'nc', name: 'NinjaCentral', url: 'https://ninjacentral.co.za/api', health: 'ok', message: 'Answering', lastCheck: '2 min ago',
    downloadsToday: 41, downloadsLimit: 450, searchesToday: 212, searchesLimit: 2000, idSearch: ['IMDb', 'TMDB', 'TVDB'], enabled: true },
  { id: 'ds', name: 'DrunkenSlug', url: 'https://drunkenslug.com/api', health: 'ok', message: 'Answering', lastCheck: '2 min ago',
    downloadsToday: 37, downloadsLimit: 100, searchesToday: 180, searchesLimit: 1000, idSearch: ['IMDb', 'TVDB', 'TVmaze'], enabled: true },
  { id: 'ng', name: 'NZBGeek', url: 'https://api.nzbgeek.info/api', health: 'failing', message: 'Login failed: the indexer rejected the API key',
    lastCheck: '5 min ago', idSearch: ['IMDb', 'TVDB'], enabled: true },
  { id: 'np', name: 'NZBPlanet', url: 'https://api.nzbplanet.net/api', health: 'off', message: 'Switched off', lastCheck: 'yesterday',
    idSearch: ['IMDb'], enabled: false },
  { id: 'dc', name: 'Digital Carnage Usenet Indexer Community Edition', url: 'https://digitalcarnage.info/api', health: 'ok', message: 'Answering, slow (4.8 s)',
    lastCheck: '2 min ago', downloadsToday: 3, downloadsLimit: 25, idSearch: ['IMDb'], enabled: true, viaProxy: true },
];

export const plays: Play[] = [
  { title: 'Dune: Part Two (2024)', when: '21:42', result: 'played', seconds: 3.4, detail: 'First healthy Source: 2160p WEB-DL from NinjaCentral' },
  { title: 'The Bear, S03E02', when: '20:15', result: 'played', seconds: 2.1, detail: 'Same season pack as the episode before' },
  { title: 'The Bear, S03E01', when: '19:44', result: 'played', seconds: 6.8, detail: '2 broken Sources skipped by the Play-time check' },
  { title: 'Perfect Days (2023)', when: '18:02', result: 'failed', detail: 'No healthy Source: 12 checked, all missing articles' },
  { title: 'Shōgun, S01E05', when: 'yesterday', result: 'played', seconds: 4.0, detail: 'First healthy Source: 1080p WEB-DL from DrunkenSlug' },
  { title: 'Arrival (2016)', when: 'yesterday', result: 'played', seconds: 3.1, detail: 'First healthy Source' },
];

export const today = { plays: 14, failed: 1, medianSeconds: 3.6 };

// What the Status page leads with, in words.
export function verdict(state: ViewState): { level: 'ok' | 'warn' | 'bad' | 'loading'; text: string } {
  if (state === 'loading') return { level: 'loading', text: 'Checking…' };
  if (state === 'empty') return { level: 'warn', text: 'KaijuFlow is not set up yet. Finish setup to start playing.' };
  if (state === 'error') return { level: 'bad', text: 'Nothing can play: AltMount is not answering.' };
  return { level: 'warn', text: 'Everything plays. One indexer is failing.' };
}

// Error-state variants of the connections, for state=error.
export const errors = {
  altmount: 'AltMount is not answering at http://altmount:8080 (connection refused). It restarts by itself; if this stays, restart KaijuFlow.',
  provider: 'Login failed: the server rejected the password.',
  tmdb: 'TMDB says this key is not valid. Check you copied the long "API Read Access Token".',
  indexerTest: 'Test search failed: the indexer answered "Incorrect user credentials".',
};

// Setup step 2 "Connect": the TMDB walkthrough, in order.
export const tmdbSteps = [
  { text: 'Make a free account at themoviedb.org', link: 'https://www.themoviedb.org/signup' },
  { text: 'Open Settings, then API, in the left sidebar', link: 'https://www.themoviedb.org/settings/api' },
  { text: 'Agree to the terms and fill in the short form (personal use)' },
  { text: 'Copy the long "API Read Access Token" (it starts with eyJ) and paste it below' },
];
export const tvdbSteps = [
  { text: 'Make an account at thetvdb.com', link: 'https://thetvdb.com/auth/register' },
  { text: 'Apply for a key (free for personal use if TVDB approves it)', link: 'https://thetvdb.com/api-information/signup' },
  { text: 'Paste the key below. If yours is a subscriber key, add your PIN too' },
];

// The ▶ Play entry and the Sources under it, as a player shows a stream list.
// A neutral, unbranded mock: not any real player's look.
export const streamTitle = 'Dune: Part Two (2024)';
export const playEntryVariants: { key: string; label: string; row: StreamRow; position: 'first' | 'second' }[] = [
  { key: '1', label: 'Symbol and word in the name', position: 'first',
    row: { name: 'KaijuFlow\n▶ Play', description: 'Plays the first release that is checked and ready' } },
  { key: '2', label: 'Two-line explanation', position: 'first',
    row: { name: 'KaijuFlow ▶ Play', description: 'Checks the releases below from the top\nand plays the first one that works' } },
  { key: '3', label: 'Short, with the count', position: 'first',
    row: { name: '▶ Play', description: 'KaijuFlow · picks from 24 releases' } },
  { key: '4', label: 'After the top release', position: 'second',
    row: { name: 'KaijuFlow ▶ Play', description: 'Not sure? Plays the first release that works' } },
  { key: '5', label: 'Plain words only', position: 'first',
    row: { name: 'KaijuFlow: Play', description: 'Play the first working release' } },
];
export const sourceRows: StreamRow[] = [
  { name: 'KaijuFlow\n2160p', description: 'Dune.Part.Two.2024.2160p.WEB-DL.DV.HDR.DDP5.1.Atmos\n💾 24.3 GB · NinjaCentral' },
  { name: 'KaijuFlow\n2160p', description: 'Dune.Part.Two.2024.2160p.UHD.BluRay.REMUX.HEVC.TrueHD\n💾 61.8 GB · DrunkenSlug' },
  { name: 'KaijuFlow\n2160p', description: 'Dune.Part.Two.2024.2160p.WEB-DL.HDR10.DDP5.1\n💾 18.9 GB · NinjaCentral' },
  { name: 'KaijuFlow\n1080p', description: 'Dune.Part.Two.2024.1080p.WEB-DL.DDP5.1.H.264\n💾 9.7 GB · DrunkenSlug' },
  { name: 'KaijuFlow\n1080p', description: 'Dune.Part.Two.2024.1080p.BluRay.x264.DTS-HD\n💾 14.2 GB · NinjaCentral' },
  { name: 'KaijuFlow\n1080p', description: 'Dune.Part.Two.2024.1080p.WEB-DL.HEVC.10bit\n💾 4.1 GB · Digital Carnage' },
  { name: 'KaijuFlow\n720p', description: 'Dune.Part.Two.2024.720p.WEB-DL.DDP5.1\n💾 3.2 GB · DrunkenSlug' },
  { name: 'KaijuFlow\n720p', description: 'Dune.Part.Two.2024.720p.BluRay.x264\n💾 5.5 GB · NinjaCentral' },
  { name: 'OtherAddon\n4K', description: 'Another addon\'s entry, for contrast\n👤 312 · 22 GB' },
  { name: 'OtherAddon\n1080p', description: 'Another addon\'s entry, for contrast\n👤 88 · 8 GB' },
];

export const pages = ['Status', 'Indexers', 'Usenet', 'Results', 'Playback', 'Install', 'Account'] as const;
export const manifestLink = 'http://192.168.4.48:1337/k7f2c9a1/manifest.json';
