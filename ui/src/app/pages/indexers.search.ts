// The Indexers page's search results (#339). The Indexers page's own ticket (#330) adds the rest here: your indexers
// (group Indexers, from the server through `useEntries`), the TMDB and TVDB keys, Add indexer. Each `target` names the
// `data-search-target` of the control on the page.
import type { SearchEntry } from '@/search/entries';

export const entries: SearchEntry[] = [
  { id: 'setting-indexer-proxy', group: 'Settings', label: 'Indexer proxy', detail: 'Indexers, Advanced', to: '/indexers', target: 'indexer-proxy' },
];
