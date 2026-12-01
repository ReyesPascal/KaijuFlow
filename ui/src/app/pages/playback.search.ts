// The Playback page's search results (#339's list, #333). `target` names the `data-search-target` on the page. Its
// words leave out "indexer", so a search for indexers finds the Indexers page, not this switch.
import type { SearchEntry } from '@/search/entries';

export const entries: SearchEntry[] = [
  {
    id: 'setting-head-start', group: 'Settings', label: 'Head start', detail: 'Playback',
    words: 'start checking when a title is opened downloads play entry', to: '/playback', target: 'head-start',
  },
];
