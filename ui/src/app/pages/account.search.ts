// The Account page's search results (#338, through #339's search box). Each `target` names a `data-search-target` on
// the page: the password form (signed out, the sign-in stands there instead and the page's title takes focus) and the
// credits.
import type { SearchEntry } from '@/search/entries';

export const entries: SearchEntry[] = [
  { id: 'setting-password', group: 'Settings', label: 'Change password', detail: 'Account, Login', words: 'login sign in', to: '/account', target: 'password' },
  { id: 'setting-credits', group: 'Settings', label: 'Credits', detail: 'Account', words: 'TMDB TheTVDB TVDB attribution', to: '/account', target: 'credits' },
];
