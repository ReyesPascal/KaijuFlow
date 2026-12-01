// PROTOTYPE, throwaway. The contract every direction implements.

export type Screen = 'status' | 'indexers' | 'connect' | 'play';
export type ViewState = 'normal' | 'empty' | 'error' | 'loading';
export type Theme = 'light' | 'dark';

export interface DirectionProps {
  screen: Screen;
  state: ViewState;
  theme: Theme;
  /** Move to another screen from inside the direction's own navigation. */
  go: (screen: Screen) => void;
}

export interface DirectionModule {
  name: string;        // e.g. "Console"
  font: string;        // the font family this direction tries
  Direction: (p: DirectionProps) => React.ReactNode;
}

export type Health = 'ok' | 'failing' | 'off' | 'checking';

export interface Indexer {
  id: string;
  name: string;
  url: string;
  health: Health;
  message: string;            // plain words, shown to the user
  lastCheck: string;          // "2 min ago"
  downloadsToday?: number;
  downloadsLimit?: number;    // daily NZB download limit, when the indexer has one
  searchesToday?: number;
  searchesLimit?: number;
  idSearch: string[];         // what Kaiju Search can ask it by (from its caps)
  enabled: boolean;
  viaProxy?: boolean;
}

export interface Play {
  title: string;
  when: string;
  result: 'played' | 'failed';
  seconds?: number;           // title to video
  detail: string;
}

export interface Preset { name: string; url: string; website: string; logo?: string }

export interface StreamRow {
  name: string;          // the player shows this as the entry's label (left column)
  description: string;   // the lines under or beside it
}
