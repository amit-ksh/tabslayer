import type { Battle, Profile } from './types';

const DEFAULT_PROFILE: Profile = {
  onboarded: false,
  privacy: 'titles',
  difficulty: 'adventurer',
  scope: 'window',
  xp: 0,
  battles: 0,
  relics: [],
};

export async function loadProfile(): Promise<Profile> {
  const { profile } = await browser.storage.local.get('profile');
  return { ...DEFAULT_PROFILE, ...(profile as Partial<Profile> | undefined) };
}

export async function saveProfile(p: Profile) {
  await browser.storage.local.set({ profile: p });
}

/** The running battle survives closing the side panel (session storage is cleared when Chrome quits). */
export interface Checkpoint {
  battle: Battle;
  program: string;
}

export async function loadCheckpoint(): Promise<Checkpoint | undefined> {
  const { checkpoint } = await browser.storage.session.get('checkpoint');
  return checkpoint as Checkpoint | undefined;
}

export async function saveCheckpoint(c: Checkpoint | undefined) {
  if (c) await browser.storage.session.set({ checkpoint: c });
  else await browser.storage.session.remove('checkpoint');
}

/** Cache AI programs by manifest hash, so the same tab set never pays twice. */
export async function cachedProgram(key: string): Promise<string | undefined> {
  const { aiCache } = await browser.storage.local.get('aiCache');
  return (aiCache as Record<string, string> | undefined)?.[key];
}

export async function cacheProgram(key: string, program: string) {
  const { aiCache } = await browser.storage.local.get('aiCache');
  const entries = Object.entries((aiCache as Record<string, string> | undefined) ?? {}).slice(-19);
  await browser.storage.local.set({ aiCache: Object.fromEntries([...entries, [key, program]]) });
}
