// AI client: sends the sanitized manifest, streams OpenUI Lang back, caches it.
// Falls back to a template program (same components, same renderer) when the AI is off or fails.
import type { Battle, Manifest } from './types';
import { SPELLS, suggest } from './engine';
import { cacheProgram, cachedProgram } from './storage';

export const BACKEND_URL: string = import.meta.env?.VITE_BACKEND_URL ?? 'http://localhost:8787';
export const AI_ENABLED = import.meta.env?.VITE_AI !== 'off';
const TIMEOUT_MS = 25_000;

async function hash(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

const q = (s: string) => JSON.stringify(s);

/** The same shape the model writes, built from template names. */
export function templateProgram(b: Battle): string {
  const boss = b.packs.find((p) => p.boss);
  const enemies = b.packs.filter((p) => !p.boss);
  const hint = suggest(b);
  const hintPack = hint && b.packs.find((p) => p.id === hint.packId);
  const lines = [
    `root = Arena(${q(b.title)}, [${enemies.map((_, i) => `e${i}`).join(', ')}], oracle${boss ? ', boss' : ''})`,
    ...(boss ? [`boss = BossCard(${q(boss.id)}, ${q(boss.fallbackName)}, ${q(boss.fallbackLore)})`] : []),
    ...enemies.map((p, i) => `e${i} = EnemyCard(${q(p.id)}, ${q(p.fallbackName)}, ${q(p.fallbackLore)})`),
    hint && hintPack
      ? `oracle = Oracle(${q(`${SPELLS[hint.spell].name} the ${hintPack.fallbackName} first.`)}, ${q(hint.spell)}, ${q(hint.packId)})`
      : `oracle = Oracle("Rest to gather mana.", "silence", "none")`,
  ];
  return lines.join('\n');
}

export interface StreamResult {
  program: string;
  source: 'ai' | 'cache' | 'template';
}

export async function summonArena(manifest: Manifest, b: Battle, onText: (text: string) => void): Promise<StreamResult> {
  if (!AI_ENABLED || b.practice) {
    const program = templateProgram(b);
    onText(program);
    return { program, source: 'template' };
  }
  const key = await hash(manifest);
  const cached = await cachedProgram(key);
  if (cached) {
    onText(cached);
    return { program: cached, source: 'cache' };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let text = '';
  try {
    const res = await fetch(`${BACKEND_URL}/encounter`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(manifest),
      signal: ctrl.signal,
    });
    if (!res.ok || !res.body) throw new Error(`Backend ${res.status}`);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += dec.decode(value, { stream: true });
      onText(stripFences(text));
    }
    text = stripFences(text);
    if (!/^root\s*=\s*Arena\(/m.test(text)) throw new Error('Model did not write an Arena');
    await cacheProgram(key, text);
    return { program: text, source: 'ai' };
  } catch (e) {
    console.warn('AI summoning failed, using template', e);
    const program = templateProgram(b);
    onText(program);
    return { program, source: 'template' };
  } finally {
    clearTimeout(timer);
  }
}

function stripFences(s: string): string {
  return s.replace(/^```[a-z-]*\s*\n?/i, '').replace(/\n?```\s*$/, '');
}

export async function chronicle(b: Battle, names: Record<string, string>): Promise<string> {
  const fallback = templateChronicle(b, names);
  if (!AI_ENABLED || b.practice) return fallback;
  try {
    const res = await fetch(`${BACKEND_URL}/chronicle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        outcome: b.outcome,
        stats: b.stats,
        turns: b.turn,
        defeated: b.packs
          .filter((p) => b.defeatedPacks.includes(p.id))
          .map((p) => ({ name: names[p.id] ?? p.fallbackName, fate: fateOf(b, p.tabIds) })),
        groups: b.packs.filter((p) => p.tabIds.some((id) => b.tabs[id]?.status === 'grouped')).map((p) => p.groupTitle),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const text = (await res.text()).trim();
    return res.ok && text ? text.slice(0, 600) : fallback;
  } catch {
    return fallback;
  }
}

/** The most common thing that happened to a pack's tabs, in plain words. */
function fateOf(b: Battle, ids: number[]): string {
  const words: Record<string, string> = { archived: 'archived', grouped: 'grouped', asleep: 'put to sleep', muted: 'silenced', gone: 'closed by hand' };
  const counts = new Map<string, number>();
  for (const id of ids) {
    const s = b.tabs[id]?.status;
    if (s && s !== 'live') counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, c) => c[1] - a[1])[0];
  return top ? words[top[0]] ?? top[0] : 'fled';
}

export function templateChronicle(b: Battle, names: Record<string, string>): string {
  const s = b.stats;
  const foes = b.defeatedPacks.map((id) => names[id]).filter(Boolean).slice(0, 3).join(', ');
  const deeds = [s.archived && `${s.archived} banished to the archive`, s.grouped && `${s.grouped} bound by portal`, s.asleep && `${s.asleep} put to sleep`, s.silenced && `${s.silenced} silenced`].filter(Boolean).join(', ');
  return `In ${b.turn} turns you faced the tabs of this window${foes ? ` and felled ${foes}` : ''}. ${deeds ? `${deeds.charAt(0).toUpperCase()}${deeds.slice(1)}.` : 'Nothing was touched.'} Every closed tab waits in your bookmarks.`;
}
