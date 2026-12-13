export type SpellId = 'silence' | 'hibernate' | 'portal' | 'archive';
export type PackKind = 'hydra' | 'mimic' | 'siren' | 'wraith' | 'guardian' | 'goblin' | 'imp' | 'golem' | 'wisp';
export type TabStatus = 'live' | 'muted' | 'asleep' | 'grouped' | 'archived' | 'gone';
export type Difficulty = 'apprentice' | 'adventurer' | 'nightmare';
export type Scope = 'window' | 'all';
export type Privacy = 'titles' | 'domains';

/** A real (or practice) tab as the game sees it. Full URLs never leave the extension. */
export interface BattleTab {
  id: number;
  windowId: number;
  url: string;
  title: string;
  domain: string;
  favIconUrl?: string;
  audible: boolean;
  muted: boolean;
  pinned: boolean;
  active: boolean;
  discarded: boolean;
  lastAccessed: number;
  status: TabStatus;
  /** For duplicate copies: which copy this is (1-based) and how many exist. */
  copy?: { index: number; total: number };
}

export interface Pack {
  id: string; // e.g. pack_audio
  kind: PackKind;
  boss: boolean;
  tabIds: number[];
  /** Deterministic Chrome tab-group title for Portal. */
  groupTitle: string;
  /** Template name, used when the AI is off or skips this pack. */
  fallbackName: string;
  fallbackLore: string;
}

export interface LogEntry {
  turn: number;
  text: string;
  tone?: 'info' | 'hit' | 'win' | 'warn';
}

export interface Stats {
  archived: number;
  grouped: number;
  asleep: number;
  silenced: number;
}

export interface Battle {
  battleNo: number;
  practice: boolean;
  scope: Scope;
  difficulty: Difficulty;
  title: string;
  packs: Pack[];
  tabs: Record<number, BattleTab>;
  focus: number;
  maxFocus: number;
  mana: number;
  maxMana: number;
  turn: number;
  log: LogEntry[];
  stats: Stats;
  outcome?: 'victory' | 'defeat' | 'fled';
  /** Relic effects resolved at battle start. */
  freeSilence: boolean;
  archiveDiscount: number;
  defeatedPacks: string[];
  lastArchive?: { urls: string[]; folderTitle: string };
}

export interface Profile {
  onboarded: boolean;
  privacy: Privacy;
  difficulty: Difficulty;
  scope: Scope;
  xp: number;
  battles: number;
  relics: string[];
}

export interface Intent {
  type: 'distract' | 'drain' | 'regrow';
  amount: number;
  label: string;
}

/** What the backend receives: sanitized, no URLs. */
export interface Manifest {
  scope: Scope;
  totalTabs: number;
  packs: {
    packId: string;
    kind: PackKind;
    boss: boolean;
    tabCount: number;
    domains: string[];
    titles: string[];
  }[];
}
