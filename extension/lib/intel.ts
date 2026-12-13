// Tab intel: turns raw Chrome tabs into battle tabs and packs, and builds the sanitized AI manifest.
// Deterministic and pure; no Chrome calls here.
import type { BattleTab, Manifest, Pack, PackKind, Privacy, Scope } from './types';

export interface RawTab {
  id?: number;
  windowId: number;
  url?: string;
  title?: string;
  favIconUrl?: string;
  audible?: boolean;
  mutedInfo?: { muted: boolean };
  pinned: boolean;
  active: boolean;
  discarded?: boolean;
  lastAccessed?: number;
}

const STALE_MS = 2 * 24 * 60 * 60 * 1000;
const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|si$|igshid$)/;

const DOCS = [/(^|\.)developer\.mozilla\.org$/, /^docs?\./, /(^|\.)readthedocs\.io$/, /(^|\.)wikipedia\.org$/, /^devdocs\.io$/, /^learn\.microsoft\.com$/, /^developer\./, /(^|\.)w3\.org$/, /^api\./];
const QA = [/(^|\.)stackoverflow\.com$/, /(^|\.)stackexchange\.com$/, /(^|\.)reddit\.com$/, /(^|\.)quora\.com$/, /(^|\.)superuser\.com$/, /(^|\.)serverfault\.com$/, /^news\.ycombinator\.com$/];
const HEAVY = [/(^|\.)youtube\.com$/, /(^|\.)netflix\.com$/, /(^|\.)twitch\.tv$/, /(^|\.)figma\.com$/, /(^|\.)spotify\.com$/, /^docs\.google\.com$/, /(^|\.)vimeo\.com$/];

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Same page = same origin + path + non-tracking query. Hash is ignored. */
export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    const params = [...u.searchParams.entries()].filter(([k]) => !TRACKING.test(k)).sort(([a], [b]) => a.localeCompare(b));
    const q = params.map(([k, v]) => `${k}=${v}`).join('&');
    return `${u.origin}${u.pathname.replace(/\/$/, '')}${q ? `?${q}` : ''}`;
  } catch {
    return url;
  }
}

function isSearch(url: string, domain: string): boolean {
  try {
    const u = new URL(url);
    if (/(^|\.)google\.[a-z.]+$/.test(domain) && u.pathname === '/search') return true;
    if (domain === 'bing.com' && u.pathname === '/search') return true;
    if (domain === 'duckduckgo.com' && u.searchParams.has('q')) return true;
    if (domain === 'search.brave.com') return true;
  } catch {
    /* not a URL */
  }
  return false;
}

/** Remove things that look personal or noisy from a title before the AI sees it. */
export function cleanTitle(title: string, domain: string): string {
  let t = title
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '') // emails
    .replace(/\(\d+\)\s*/g, '') // unread counters like "(3) Inbox"
    .replace(/\b\d{5,}\b/g, '') // long ids
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!t) t = domain;
  return t.length > 60 ? `${t.slice(0, 57)}...` : t;
}

export function toBattleTabs(raw: RawTab[]): BattleTab[] {
  return raw
    .filter((t) => t.id !== undefined && t.url && /^https?:/.test(t.url))
    .map((t) => {
      const domain = domainOf(t.url!);
      return {
        id: t.id!,
        windowId: t.windowId,
        url: t.url!,
        title: t.title || domain,
        domain,
        favIconUrl: t.favIconUrl,
        audible: !!t.audible,
        muted: !!t.mutedInfo?.muted,
        pinned: t.pinned,
        active: t.active,
        discarded: !!t.discarded,
        lastAccessed: t.lastAccessed ?? Date.now(),
        status: 'live' as const,
      };
    });
}

const META: Record<string, { kind: PackKind; groupTitle: string; name: string; lore: string }> = {
  pack_dup: { kind: 'hydra', groupTitle: 'Duplicates', name: 'Copy Hydra', lore: 'Cut one head, two remain open.' },
  pack_mimic: { kind: 'mimic', groupTitle: 'Duplicates', name: 'Tab Mimic', lore: 'It looks just like a tab you already have.' },
  pack_audio: { kind: 'siren', groupTitle: 'Noise', name: 'Autoplay Siren', lore: 'Sings from a tab you cannot find.' },
  pack_stale: { kind: 'wraith', groupTitle: 'Old tabs', name: 'Stale Wraith', lore: 'Opened days ago. Never read.' },
  pack_docs: { kind: 'guardian', groupTitle: 'Reference', name: 'Docs Guardian', lore: 'Guards knowledge you meant to read.' },
  pack_qa: { kind: 'goblin', groupTitle: 'Answers', name: 'Answer Goblins', lore: 'Each one is almost the answer.' },
  pack_search: { kind: 'imp', groupTitle: 'Searches', name: 'Query Imps', lore: 'Small, many, and still searching.' },
  pack_heavy: { kind: 'golem', groupTitle: 'Media', name: 'Memory Golem', lore: 'Heavy, slow, and eating your RAM.' },
  pack_misc: { kind: 'wisp', groupTitle: 'Misc', name: 'Wandering Wisps', lore: 'Drifting tabs with no clear purpose.' },
};

/**
 * Sort tabs into packs. Each tab joins at most one pack, first match wins:
 * extra duplicate copies, audible, stale, docs, Q&A, search, heavy media, everything else.
 * Pinned tabs are left out of the battle entirely.
 */
export function classify(tabs: BattleTab[], now = Date.now()): { tabs: BattleTab[]; packs: Pack[] } {
  const fighters = tabs.filter((t) => !t.pinned);
  const assigned = new Map<number, string>();

  // Duplicates: keep the most recently used copy of each page, the rest are enemies.
  const byPage = new Map<string, BattleTab[]>();
  for (const t of fighters) {
    const key = normalizeUrl(t.url);
    byPage.set(key, [...(byPage.get(key) ?? []), t]);
  }
  const extras: number[] = [];
  for (const copies of byPage.values()) {
    if (copies.length < 2) continue;
    const sorted = [...copies].sort((a, b) => Number(b.active) - Number(a.active) || b.lastAccessed - a.lastAccessed);
    sorted.forEach((t, i) => {
      t.copy = { index: i + 1, total: copies.length };
      if (i > 0 && !t.audible) extras.push(t.id);
    });
  }
  const dupId = extras.length >= 3 ? 'pack_dup' : 'pack_mimic';
  for (const id of extras) assigned.set(id, dupId);

  for (const t of fighters) {
    if (assigned.has(t.id)) continue;
    let pack = 'pack_misc';
    if (t.audible && !t.muted) pack = 'pack_audio';
    else if (!t.active && now - t.lastAccessed > STALE_MS) pack = 'pack_stale';
    else if (DOCS.some((r) => r.test(t.domain))) pack = 'pack_docs';
    else if (QA.some((r) => r.test(t.domain))) pack = 'pack_qa';
    else if (isSearch(t.url, t.domain)) pack = 'pack_search';
    else if (HEAVY.some((r) => r.test(t.domain))) pack = 'pack_heavy';
    assigned.set(t.id, pack);
  }

  const order = ['pack_dup', 'pack_mimic', 'pack_audio', 'pack_stale', 'pack_docs', 'pack_qa', 'pack_search', 'pack_heavy', 'pack_misc'];
  const packs: Pack[] = [];
  for (const id of order) {
    const tabIds = fighters.filter((t) => assigned.get(t.id) === id).map((t) => t.id);
    if (!tabIds.length) continue;
    // A lone active tab is not worth a fight.
    if (tabIds.length === 1 && fighters.find((t) => t.id === tabIds[0])?.active) continue;
    const m = META[id]!;
    packs.push({ id, kind: m.kind, boss: id === 'pack_dup', tabIds, groupTitle: m.groupTitle, fallbackName: m.name, fallbackLore: m.lore });
  }
  return { tabs, packs };
}

export function buildManifest(tabs: Record<number, BattleTab>, packs: Pack[], scope: Scope, privacy: Privacy): Manifest {
  return {
    scope,
    totalTabs: Object.keys(tabs).length,
    packs: packs.map((p) => {
      const ts = p.tabIds.map((id) => tabs[id]).filter((t): t is BattleTab => !!t);
      const domains = [...new Set(ts.map((t) => t.domain))].slice(0, 4);
      const titles = privacy === 'titles' ? [...new Set(ts.map((t) => cleanTitle(t.title, t.domain)))].slice(0, 5) : [];
      return { packId: p.id, kind: p.kind, boss: p.boss, tabCount: p.tabIds.length, domains, titles };
    }),
  };
}
