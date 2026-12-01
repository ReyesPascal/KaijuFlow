// Every page of the settings app with its address (spec #323 "Pages and what each holds"). The server answers each
// address with the app (src/uiPages.ts holds the same first path segments); the browser test loads every one.

export type PageId = 'status' | 'indexers' | 'usenet' | 'results' | 'playback' | 'install' | 'account';

export interface Page {
  id: PageId;
  path: string;
  title: string;
  /** One line under the title. */
  summary: string;
  /**
   * What the page will hold, said on its stub until its ticket builds it. An item with a `target` stands in for that
   * setting, so a search result for it (#339) lands there until the page is built.
   */
  coming: Coming[];
}

export type Coming = string | { text: string; target: string };

export const pages: Page[] = [
  {
    id: 'status', path: '/status', title: 'Status', summary: 'Whether everything plays, at a glance.',
    coming: ['A one-line verdict with the one action that fixes it', 'Connections, each with its state and when it was checked', 'Recent plays and how long each took to start', "Today's plays, and this KaijuFlow's version with Clear cache"],
  },
  {
    id: 'indexers', path: '/indexers', title: 'Indexers', summary: 'Where KaijuFlow searches for releases.',
    coming: ['Your indexers, failing first, each with its state and use of today\'s limits', 'Title lookups: the TMDB and TVDB keys', 'Add indexer from a list of popular indexers, or by hand', { text: 'Advanced: the indexer proxy', target: 'indexer-proxy' }],
  },
  {
    id: 'usenet', path: '/usenet', title: 'Usenet', summary: 'Your Usenet provider and the built-in AltMount.',
    coming: ["Your provider's server, login and connections, tested on Save", 'Advanced: verify TLS certificates', "AltMount's state"],
  },
  {
    id: 'results', path: '/results', title: 'Results', summary: 'Which releases your player lists, and in what order.',
    coming: ['The resolutions to show', 'What to prefer, in order', 'How many entries per resolution', 'The entry style, with a preview'],
  },
  {
    id: 'playback', path: '/playback', title: 'Playback', summary: 'How KaijuFlow starts a play.',
    coming: ['The Head start switch, with what it costs'],
  },
  {
    id: 'install', path: '/install', title: 'Install', summary: 'Add KaijuFlow to your player.',
    coming: ['The manifest link other devices on your network can reach'],
  },
  {
    id: 'account', path: '/account', title: 'Account', summary: 'Your login, and the credits KaijuFlow owes.',
    coming: ['Your login', 'The credits TMDB and TVDB require'],
  },
];

export interface SetupStep {
  n: 1 | 2 | 3;
  path: string;
  title: string;
  coming: string[];
}

/** First-time setup: three screens, each at its own address. */
export const setupSteps: SetupStep[] = [
  { n: 1, path: '/setup/login', title: 'Create login', coming: ['The login for this KaijuFlow, and what it is for'] },
  { n: 2, path: '/setup/connect', title: 'Connect', coming: ['Your Usenet provider', 'The TMDB key', 'Your first indexer', 'The TVDB key (optional)'] },
  { n: 3, path: '/setup/try', title: 'Try it and install', coming: ['A search for a well-known title, and the manifest link'] },
];
