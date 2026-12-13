// App state: the engine's Battle plus screen and UI state. All game rules go through lib/engine.
import { create } from 'zustand';
import { buildManifest, classify, toBattleTabs, type RawTab } from '../lib/intel';
import * as engine from '../lib/engine';
import * as exec from '../lib/executor';
import { chronicle, summonArena, type StreamResult } from '../lib/ai';
import { practiceTabs } from '../lib/practice';
import { loadCheckpoint, loadProfile, saveCheckpoint, saveProfile } from '../lib/storage';
import type { Battle, Profile, SpellId } from '../lib/types';
import { extractNames } from './library';

export type Screen = 'loading' | 'onboarding' | 'title' | 'summoning' | 'arena' | 'end';

export interface Scout {
  total: number;
  duplicates: number;
  audible: number;
  stale: number;
  otherScopeTotal: number;
}

interface ConfirmState {
  packId: string;
  tabIds: number[];
  checked: number[];
}

interface State {
  screen: Screen;
  profile: Profile;
  scout?: Scout;
  battle?: Battle;
  program: string;
  streaming: boolean;
  source?: StreamResult['source'];
  names: Record<string, string>;
  selected?: SpellId;
  confirm?: ConfirmState;
  toast?: string;
  busy: boolean;
  chronicle?: string;
  reward?: { xp: number; levelBefore: number; relics: string[] };
  /** Last spell effect, for the hit animation on a card. `n` changes on every hit. */
  fx?: { packId: string; text: string; n: number };

  init(): Promise<void>;
  finishOnboarding(privacy: Profile['privacy'], practice: boolean): Promise<void>;
  setPref(p: Partial<Pick<Profile, 'difficulty' | 'scope' | 'privacy'>>): Promise<void>;
  rescout(): Promise<void>;
  enter(practice?: boolean): Promise<void>;
  select(spell: SpellId | undefined): void;
  target(packId: string): Promise<void>;
  cast(spell: SpellId, packId: string): Promise<void>;
  toggleConfirm(tabId: number): void;
  confirmArchive(): Promise<void>;
  cancelConfirm(): void;
  rest(): void;
  flee(): void;
  undoBanish(): Promise<void>;
  toCamp(): Promise<void>;
  syncTab(tabId: number, change: Parameters<typeof engine.syncTab>[2]): void;
  say(text: string): void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let fxN = 0;
const FX: Record<SpellId, string> = { silence: 'MUTED', hibernate: 'ASLEEP', portal: 'GROUPED', archive: 'ARCHIVED' };
const hit = (packId: string, text: string) => useGame.setState({ fx: { packId, text, n: ++fxN } });

async function queryTabs(scope: Profile['scope']): Promise<RawTab[]> {
  return (await browser.tabs.query(scope === 'window' ? { currentWindow: true } : {})) as RawTab[];
}

export const useGame = create<State>((set, get) => ({
  screen: 'loading',
  profile: { onboarded: false, privacy: 'titles', difficulty: 'adventurer', scope: 'window', xp: 0, battles: 0, relics: [] },
  program: '',
  streaming: false,
  names: {},
  busy: false,

  async init() {
    const profile = await loadProfile();
    set({ profile });
    const cp = await loadCheckpoint();
    if (cp && !cp.battle.outcome) {
      set({ battle: cp.battle, program: cp.program, names: extractNames(cp.program), screen: 'arena' });
      return;
    }
    if (!profile.onboarded) return set({ screen: 'onboarding' });
    await get().rescout();
    set({ screen: 'title' });
  },

  async finishOnboarding(privacy, practice) {
    const profile = { ...get().profile, privacy, onboarded: true };
    await saveProfile(profile);
    set({ profile });
    if (practice) return get().enter(true);
    await get().rescout();
    set({ screen: 'title' });
  },

  async setPref(p) {
    const profile = { ...get().profile, ...p };
    await saveProfile(profile);
    set({ profile });
    if (p.scope) await get().rescout();
  },

  async rescout() {
    const { scope } = get().profile;
    const [mine, other] = await Promise.all([queryTabs(scope), queryTabs(scope === 'window' ? 'all' : 'window')]);
    const tabs = toBattleTabs(mine);
    const { packs } = classify(tabs);
    const count = (id: string) => packs.find((p) => p.id === id)?.tabIds.length ?? 0;
    set({
      scout: {
        total: tabs.length,
        duplicates: count('pack_dup') + count('pack_mimic'),
        audible: count('pack_audio'),
        stale: count('pack_stale'),
        otherScopeTotal: toBattleTabs(other).length,
      },
    });
  },

  async enter(practice = false) {
    const { profile } = get();
    const raw = practice ? practiceTabs() : await queryTabs(profile.scope);
    const { tabs, packs } = classify(toBattleTabs(raw));
    if (!packs.length) {
      get().say('No monsters here. Your tabs are already tidy.');
      return;
    }
    const title = practice ? 'The Training Grounds' : profile.scope === 'window' ? 'The Window Crypt' : 'The Many-Windowed Keep';
    const battle = engine.newBattle({ tabs, packs, profile, practice, title });
    set({ battle, screen: 'summoning', program: '', streaming: true, source: undefined, selected: undefined, confirm: undefined, chronicle: undefined, reward: undefined });
    const manifest = buildManifest(battle.tabs, packs, profile.scope, profile.privacy);
    const res = await summonArena(manifest, battle, (text) => set({ program: text }));
    const names = extractNames(res.program);
    set({ program: res.program, source: res.source, streaming: false, names });
    await saveCheckpoint({ battle, program: res.program });
    // Let the player see the summoning finish before the arena opens.
    setTimeout(() => get().screen === 'summoning' && set({ screen: 'arena' }), res.source === 'ai' ? 900 : 1400);
  },

  select(spell) {
    set({ selected: get().selected === spell ? undefined : spell });
  },

  async target(packId) {
    const { selected } = get();
    if (!selected) {
      get().say('Pick a spell first (keys 1-4), then the enemy.');
      return;
    }
    await get().cast(selected, packId);
  },

  async cast(spell, packId) {
    const { battle, busy, names } = get();
    if (!battle || busy) return;
    const check = engine.validate(battle, spell, packId);
    if (!check.ok) {
      get().say(check.reason);
      return;
    }
    if (spell === 'archive') {
      const ids = check.tabs.map((t) => t.id);
      set({ confirm: { packId, tabIds: ids, checked: ids }, selected: undefined });
      return;
    }
    set({ busy: true });
    const pack = battle.packs.find((p) => p.id === packId)!;
    const done = await exec.cast(battle, spell, pack, check.tabs);
    if (done.length) hit(packId, `${done.length} ${FX[spell]}`);
    await commit(engine.applyCast(battle, spell, packId, done, names));
    set({ busy: false, selected: undefined });
  },

  toggleConfirm(tabId) {
    const c = get().confirm;
    if (!c) return;
    const checked = c.checked.includes(tabId) ? c.checked.filter((x) => x !== tabId) : [...c.checked, tabId];
    set({ confirm: { ...c, checked } });
  },

  async confirmArchive() {
    const { battle, confirm, names } = get();
    if (!battle || !confirm || !confirm.checked.length) return;
    const check = engine.validate(battle, 'archive', confirm.packId);
    if (!check.ok) {
      set({ confirm: undefined });
      get().say(check.reason);
      return;
    }
    // Only tabs that are both still eligible and ticked by the player.
    const tabs = check.tabs.filter((t) => confirm.checked.includes(t.id));
    set({ busy: true });
    const res = await exec.archive(battle, tabs);
    if (res.doneIds.length) hit(confirm.packId, `${res.doneIds.length} ${FX.archive}`);
    let next = engine.applyCast(battle, 'archive', confirm.packId, res.doneIds, names);
    if (res.urls.length) next = { ...next, lastArchive: { urls: res.urls, folderTitle: res.folderTitle } };
    await commit(next);
    set({ busy: false, confirm: undefined });
  },

  cancelConfirm() {
    set({ confirm: undefined });
  },

  rest() {
    const { battle } = get();
    if (battle && !battle.outcome) void commit(engine.rest(battle));
  },

  flee() {
    const { battle } = get();
    if (battle && !battle.outcome) void commit(engine.flee(battle));
  },

  async undoBanish() {
    const { battle } = get();
    if (!battle?.lastArchive) return;
    const n = await exec.reopen(battle.lastArchive.urls);
    set({ battle: { ...battle, lastArchive: undefined } });
    get().say(`Reopened ${n} tab${n === 1 ? '' : 's'}. The bookmarks stay too.`);
  },

  async toCamp() {
    await saveCheckpoint(undefined);
    set({ battle: undefined, program: '', screen: 'title' });
    await get().rescout();
  },

  syncTab(tabId, change) {
    const { battle } = get();
    if (!battle || battle.practice || battle.outcome || !battle.tabs[tabId]) return;
    void commit(engine.syncTab(battle, tabId, change));
  },

  say(text) {
    clearTimeout(toastTimer);
    set({ toast: text });
    toastTimer = setTimeout(() => set({ toast: undefined }), 3200);
  },
}));

/** Store a new battle state; on the end of a battle, award XP and relics once. */
async function commit(next: Battle) {
  const { battle: prev, program, profile, names } = useGame.getState();
  useGame.setState({ battle: next });
  if (next.outcome && !prev?.outcome) {
    const xp = engine.xpFor(next);
    const relics = engine.relicsWon(next, profile.relics);
    const levelBefore = engine.levelOf(profile.xp).level;
    const updated: Profile = { ...profile, xp: profile.xp + xp, battles: next.practice ? profile.battles : profile.battles + 1, relics: [...profile.relics, ...relics] };
    await saveProfile(updated);
    await saveCheckpoint(undefined);
    useGame.setState({ profile: updated, reward: { xp, levelBefore, relics }, chronicle: undefined });
    setTimeout(() => useGame.setState({ screen: 'end' }), 700);
    const text = await chronicle(next, names);
    useGame.setState({ chronicle: text });
    return;
  }
  await saveCheckpoint({ battle: next, program });
}
