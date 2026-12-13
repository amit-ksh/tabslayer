// The game engine: pure functions over Battle. It decides what a spell may touch; the executor
// performs it on Chrome; the engine then applies only what really happened.
import type { Battle, BattleTab, Difficulty, Intent, Pack, Profile, SpellId, TabStatus } from './types';

export const SPELLS: Record<SpellId, { name: string; cost: number; verb: string; hint: string }> = {
  silence: { name: 'Silence', cost: 1, verb: 'muted', hint: 'Mute tabs playing sound.' },
  hibernate: { name: 'Hibernate', cost: 2, verb: 'put to sleep', hint: 'Unload tabs from memory. They stay in the strip.' },
  portal: { name: 'Portal', cost: 3, verb: 'gathered', hint: 'Gather the pack into a Chrome tab group.' },
  archive: { name: 'Archive', cost: 4, verb: 'archived', hint: 'Save to bookmarks, then close. Asks first.' },
};
export const SPELL_ORDER: SpellId[] = ['silence', 'hibernate', 'portal', 'archive'];

const DIFFICULTY: Record<Difficulty, number> = { apprentice: 0.5, adventurer: 1, nightmare: 1.5 };
const MANA_REGEN = 2;

export const RELICS: Record<string, { name: string; text: string; packId: string }> = {
  siren_earplug: { name: "Siren's Earplug", text: 'Your first Silence each battle is free.', packId: 'pack_audio' },
  hydra_fang: { name: 'Hydra Fang', text: 'Archive costs 1 less mana.', packId: 'pack_dup' },
};

export function newBattle(opts: {
  tabs: BattleTab[];
  packs: Pack[];
  profile: Profile;
  practice: boolean;
  title: string;
}): Battle {
  const { profile } = opts;
  return {
    battleNo: profile.battles + 1,
    practice: opts.practice,
    scope: profile.scope,
    difficulty: profile.difficulty,
    title: opts.title,
    packs: opts.packs,
    tabs: Object.fromEntries(opts.tabs.map((t) => [t.id, t])),
    focus: 100,
    maxFocus: 100,
    mana: 5,
    maxMana: 8,
    turn: 1,
    log: [{ turn: 1, text: 'The tabs stir. Choose a spell, then a target.', tone: 'info' }],
    stats: { archived: 0, grouped: 0, asleep: 0, silenced: 0 },
    freeSilence: profile.relics.includes('siren_earplug'),
    archiveDiscount: profile.relics.includes('hydra_fang') ? 1 : 0,
    defeatedPacks: [],
  };
}

export const liveTabs = (b: Battle, p: Pack): BattleTab[] =>
  p.tabIds.map((id) => b.tabs[id]).filter((t): t is BattleTab => !!t && t.status === 'live');

export const isDefeated = (b: Battle, p: Pack) => liveTabs(b, p).length === 0;
export const alivePacks = (b: Battle) => b.packs.filter((p) => !isDefeated(b, p));

export function spellCost(b: Battle, spell: SpellId): number {
  if (spell === 'silence' && b.freeSilence) return 0;
  if (spell === 'archive') return Math.max(1, SPELLS.archive.cost - b.archiveDiscount);
  return SPELLS[spell].cost;
}

/** Which live tabs in the pack this spell can act on. Safety rules live here. */
export function eligibleTabs(b: Battle, spell: SpellId, p: Pack): BattleTab[] {
  const live = liveTabs(b, p);
  switch (spell) {
    case 'silence':
      return live.filter((t) => t.audible && !t.muted);
    case 'hibernate':
      return live.filter((t) => !t.active && !t.audible && !t.discarded);
    case 'portal':
      return live;
    case 'archive':
      return live.filter((t) => !t.active && !t.pinned);
  }
}

export type Check = { ok: true; tabs: BattleTab[]; cost: number } | { ok: false; reason: string };

export function validate(b: Battle, spell: SpellId, packId: string): Check {
  if (b.outcome) return { ok: false, reason: 'The battle is over.' };
  const p = b.packs.find((x) => x.id === packId);
  if (!p) return { ok: false, reason: 'No such enemy.' };
  if (isDefeated(b, p)) return { ok: false, reason: 'That enemy is already defeated.' };
  const cost = spellCost(b, spell);
  if (b.mana < cost) return { ok: false, reason: `Not enough mana: ${SPELLS[spell].name} needs ${cost}.` };
  const tabs = eligibleTabs(b, spell, p);
  if (!tabs.length) {
    const why: Record<SpellId, string> = {
      silence: 'Nothing in this pack is making sound.',
      hibernate: 'These tabs cannot sleep: they are active or still playing sound. Silence them first.',
      portal: 'Nothing left to gather.',
      archive: 'Only the tab you are looking at is left. It stays open.',
    };
    return { ok: false, reason: why[spell] };
  }
  return { ok: true, tabs, cost };
}

export function intentOf(b: Battle, p: Pack): Intent {
  const n = liveTabs(b, p).length;
  const m = DIFFICULTY[b.difficulty];
  const dmg = (x: number) => Math.max(1, Math.round(x * m));
  switch (p.kind) {
    case 'hydra':
      return { type: 'regrow', amount: dmg(5), label: `Regrow: ${dmg(5)} Focus` };
    case 'siren':
      return { type: 'distract', amount: dmg(3 + n), label: `Sing ${dmg(3 + n)}` };
    case 'wraith':
      return { type: 'drain', amount: 1, label: 'Drain 1 mana' };
    case 'golem':
      return { type: 'distract', amount: dmg(4), label: `Hog memory ${dmg(4)}` };
    default:
      return { type: 'distract', amount: dmg(1 + Math.ceil(n / 3)), label: `Distract ${dmg(1 + Math.ceil(n / 3))}` };
  }
}

const STATUS: Record<SpellId, TabStatus> = { silence: 'muted', hibernate: 'asleep', portal: 'grouped', archive: 'archived' };
const STAT: Record<SpellId, keyof Battle['stats']> = { silence: 'silenced', hibernate: 'asleep', portal: 'grouped', archive: 'archived' };

/**
 * Apply a spell whose real effect already happened on `doneIds` (from the executor).
 * Then enemies act. Returns a new Battle.
 */
export function applyCast(prev: Battle, spell: SpellId, packId: string, doneIds: number[], names: Record<string, string> = {}): Battle {
  const b: Battle = structuredClone(prev);
  const p = b.packs.find((x) => x.id === packId)!;
  if (!doneIds.length) {
    b.log.push({ turn: b.turn, text: `${SPELLS[spell].name} fizzled: Chrome refused. No mana spent.`, tone: 'warn' });
    return b;
  }
  b.mana -= spellCost(b, spell);
  if (spell === 'silence') b.freeSilence = false;
  for (const id of doneIds) if (b.tabs[id]) b.tabs[id].status = STATUS[spell];
  b.stats[STAT[spell]] += doneIds.length;
  const s = doneIds.length === 1 ? '' : 's';
  const where = spell === 'portal' ? ` into the "${p.groupTitle}" group` : '';
  b.log.push({ turn: b.turn, text: `${SPELLS[spell].name}: ${doneIds.length} tab${s} ${SPELLS[spell].verb}${where}.`, tone: 'hit' });
  markDefeats(b, names);
  return enemyPhase(b);
}

/** Skip casting: enemies act, mana regenerates. */
export function rest(prev: Battle): Battle {
  const b: Battle = structuredClone(prev);
  b.log.push({ turn: b.turn, text: 'You catch your breath.', tone: 'info' });
  return enemyPhase(b);
}

function markDefeats(b: Battle, names: Record<string, string>) {
  for (const p of b.packs) {
    if (!b.defeatedPacks.includes(p.id) && isDefeated(b, p)) {
      b.defeatedPacks.push(p.id);
      b.log.push({ turn: b.turn, text: `${p.boss ? 'BOSS DOWN' : 'Defeated'}: ${names[p.id] ?? p.fallbackName}.`, tone: 'win' });
    }
  }
}

function enemyPhase(b: Battle): Battle {
  if (!alivePacks(b).length) {
    b.outcome = 'victory';
    b.log.push({ turn: b.turn, text: 'The window falls silent. Victory.', tone: 'win' });
    return b;
  }
  let focusLoss = 0;
  let drained = 0;
  for (const p of alivePacks(b)) {
    const it = intentOf(b, p);
    if (it.type === 'drain') drained += it.amount;
    else focusLoss += it.amount;
  }
  b.focus = Math.max(0, b.focus - focusLoss);
  b.mana = Math.max(0, b.mana - drained);
  const parts = [focusLoss && `-${focusLoss} Focus`, drained && `-${drained} mana`].filter(Boolean).join(', ');
  if (parts) b.log.push({ turn: b.turn, text: `The tabs strike back: ${parts}.`, tone: 'warn' });
  if (b.focus <= 0) {
    b.outcome = 'defeat';
    b.log.push({ turn: b.turn, text: 'Your Focus shatters. The tabs win this round.', tone: 'warn' });
    return b;
  }
  b.turn += 1;
  b.mana = Math.min(b.maxMana, b.mana + MANA_REGEN);
  return b;
}

/** Keep the battle in step with what happened in the real browser. */
export function syncTab(prev: Battle, tabId: number, change: { removed?: boolean; audible?: boolean; muted?: boolean; discarded?: boolean; active?: boolean }): Battle {
  const t = prev.tabs[tabId];
  if (!t) return prev;
  const b: Battle = structuredClone(prev);
  const n = b.tabs[tabId]!;
  if (change.removed) {
    if (n.status === 'live') b.log.push({ turn: b.turn, text: `A tab fled the field: ${n.domain}.`, tone: 'info' });
    n.status = n.status === 'archived' ? 'archived' : 'gone';
  }
  if (change.audible !== undefined) n.audible = change.audible;
  if (change.muted !== undefined) n.muted = change.muted;
  if (change.discarded !== undefined) n.discarded = change.discarded;
  if (change.active !== undefined) n.active = change.active;
  for (const p of b.packs) {
    if (!b.defeatedPacks.includes(p.id) && isDefeated(b, p)) b.defeatedPacks.push(p.id);
  }
  if (!b.outcome && !alivePacks(b).length) {
    b.outcome = 'victory';
    b.log.push({ turn: b.turn, text: 'The window falls silent. Victory.', tone: 'win' });
  }
  return b;
}

export function flee(prev: Battle): Battle {
  const b: Battle = structuredClone(prev);
  b.outcome = 'fled';
  b.log.push({ turn: b.turn, text: 'You leave the dungeon. Your progress is kept.', tone: 'info' });
  return b;
}

export function xpFor(b: Battle): number {
  const s = b.stats;
  let xp = s.archived * 20 + s.grouped * 10 + s.asleep * 10 + s.silenced * 15;
  if (b.defeatedPacks.includes('pack_dup')) xp += 100;
  if (b.outcome === 'victory') xp += 50;
  return b.practice ? Math.round(xp / 2) : xp;
}

/** Level n needs 150 * n * (n + 1) / 2 total XP; level 1 starts at 0. */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let floor = 0;
  while (xp >= floor + 150 * level) {
    floor += 150 * level;
    level += 1;
  }
  return { level, into: xp - floor, need: 150 * level };
}

const TITLES = ['Tab Novice', 'Tab Wrangler', 'Tabslayer of the Dozen', 'Window Warden', 'Strip Sorcerer', 'Archmage of Tabs'];
export const titleFor = (level: number) => TITLES[Math.min(level - 1, TITLES.length - 1)];

export function relicsWon(b: Battle, owned: string[]): string[] {
  if (b.practice || b.outcome !== 'victory') return [];
  return Object.entries(RELICS)
    .filter(([id, r]) => !owned.includes(id) && b.defeatedPacks.includes(r.packId))
    .map(([id]) => id);
}

/** Deterministic hint, used when the AI is off and as a sanity check on AI hints. */
export function suggest(b: Battle): { spell: SpellId; packId: string } | undefined {
  const alive = alivePacks(b);
  const ok = (spell: SpellId, p: Pack) => validate(b, spell, p.id).ok;
  const siren = alive.find((p) => p.kind === 'siren' && ok('silence', p));
  if (siren) return { spell: 'silence', packId: siren.id };
  const boss = alive.find((p) => p.boss && ok('archive', p));
  if (boss) return { spell: 'archive', packId: boss.id };
  const biggest = [...alive].sort((a, b2) => liveTabs(b, b2).length - liveTabs(b, a).length);
  for (const spell of ['portal', 'hibernate', 'silence'] as SpellId[]) {
    const p = biggest.find((x) => ok(spell, x));
    if (p) return { spell, packId: p.id };
  }
  return undefined;
}
