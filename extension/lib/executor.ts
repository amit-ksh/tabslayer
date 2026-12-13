// The Action Executor: the only code that changes real tabs. It acts only on tab ids the engine
// approved, re-checks each tab live before touching it, and reports which ones really changed.
// In practice mode it changes nothing.
import type { Battle, BattleTab, Pack, SpellId } from './types';

const GROUP_COLORS = { pack_docs: 'blue', pack_qa: 'green', pack_search: 'yellow', pack_heavy: 'red', pack_stale: 'grey', pack_audio: 'pink', pack_misc: 'purple', pack_dup: 'orange', pack_mimic: 'orange' } as const;
const ROOT_FOLDER = 'TABSLAYER Archive';

export interface ArchiveResult {
  doneIds: number[];
  folderTitle: string;
  urls: string[];
}

async function liveTab(id: number) {
  try {
    return await browser.tabs.get(id);
  } catch {
    return undefined;
  }
}

export async function cast(b: Battle, spell: Exclude<SpellId, 'archive'>, pack: Pack, tabs: BattleTab[]): Promise<number[]> {
  if (b.practice) return tabs.map((t) => t.id);
  const done: number[] = [];
  if (spell === 'silence') {
    for (const t of tabs) {
      try {
        await browser.tabs.update(t.id, { muted: true });
        done.push(t.id);
      } catch {
        /* tab is gone */
      }
    }
  } else if (spell === 'hibernate') {
    for (const t of tabs) {
      const now = await liveTab(t.id);
      if (!now || now.active || now.audible || now.pinned) continue; // re-check safety at the last moment
      try {
        const res = await browser.tabs.discard(t.id);
        if (res) done.push(t.id);
      } catch {
        /* Chrome may refuse to discard some tabs */
      }
    }
  } else if (spell === 'portal') {
    // Tab groups cannot span windows: one group per window.
    const byWindow = new Map<number, number[]>();
    for (const t of tabs) {
      const now = await liveTab(t.id);
      if (!now || now.pinned) continue;
      byWindow.set(now.windowId, [...(byWindow.get(now.windowId) ?? []), t.id]);
    }
    for (const [windowId, ids] of byWindow) {
      try {
        // Name the window: otherwise Chrome uses the caller's window, which may not hold groups.
        const groupId = await browser.tabs.group({ tabIds: ids as [number, ...number[]], createProperties: { windowId } });
        await browser.tabGroups.update(groupId, { title: pack.groupTitle, color: GROUP_COLORS[pack.id as keyof typeof GROUP_COLORS] ?? 'grey', collapsed: true });
        done.push(...ids);
      } catch (e) {
        console.warn('Portal failed', e);
      }
    }
  }
  return done;
}

async function archiveRoot(): Promise<string> {
  const found = (await browser.bookmarks.search({ title: ROOT_FOLDER })).find((n) => !n.url);
  if (found) return found.id;
  const tree = await browser.bookmarks.getTree();
  // "Other bookmarks" is the second root child in Chrome; fall back to the first folder.
  const roots = tree[0]?.children ?? [];
  const parent = roots[1] ?? roots[0];
  return (await browser.bookmarks.create({ parentId: parent?.id, title: ROOT_FOLDER })).id;
}

/**
 * Archive Banish: bookmark every chosen tab into a dated folder, verify the bookmarks exist,
 * and only then close the tabs whose bookmark was saved.
 */
export async function archive(b: Battle, tabs: BattleTab[]): Promise<ArchiveResult> {
  const date = new Date().toISOString().slice(0, 10);
  const folderTitle = `${date} Battle ${b.battleNo}`;
  if (b.practice) return { doneIds: tabs.map((t) => t.id), folderTitle, urls: [] };

  const rootId = await archiveRoot();
  const existing = (await browser.bookmarks.getChildren(rootId)).find((n) => !n.url && n.title === folderTitle);
  const folderId = existing?.id ?? (await browser.bookmarks.create({ parentId: rootId, title: folderTitle })).id;

  const saved: { tabId: number; url: string }[] = [];
  for (const t of tabs) {
    const now = await liveTab(t.id);
    if (!now?.url || now.active || now.pinned) continue;
    try {
      const bm = await browser.bookmarks.create({ parentId: folderId, title: now.title || t.title, url: now.url });
      if (bm.url) saved.push({ tabId: t.id, url: now.url });
    } catch (e) {
      console.warn('Bookmark failed', e);
    }
  }
  // Verify: the folder must really hold each URL before its tab closes.
  const inFolder = new Set((await browser.bookmarks.getChildren(folderId)).map((n) => n.url));
  const safe = saved.filter((s) => inFolder.has(s.url));
  if (safe.length) await browser.tabs.remove(safe.map((s) => s.tabId));
  return { doneIds: safe.map((s) => s.tabId), folderTitle, urls: safe.map((s) => s.url) };
}

/** Undo the last banish: reopen the tabs in the background. Bookmarks are kept. */
export async function reopen(urls: string[]): Promise<number> {
  let n = 0;
  for (const url of urls) {
    try {
      await browser.tabs.create({ url, active: false });
      n += 1;
    } catch {
      /* ignore */
    }
  }
  return n;
}

export async function focusTab(t: BattleTab) {
  try {
    await browser.tabs.update(t.id, { active: true });
    await browser.windows.update(t.windowId, { focused: true });
  } catch {
    /* gone */
  }
}
