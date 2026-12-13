// Practice battle: pretend tabs, so the player learns the spells without touching real ones.
import type { RawTab } from './intel';

const DAY = 24 * 60 * 60 * 1000;

export function practiceTabs(now = Date.now()): RawTab[] {
  let id = -1000;
  const t = (url: string, title: string, extra: Partial<RawTab> = {}): RawTab => ({ id: id--, windowId: -1, url, title, pinned: false, active: false, lastAccessed: now - 60_000, ...extra });
  return [
    t('https://music.example/lofi', 'lofi beats to debug to', { audible: true }),
    t('https://github.com/acme/app/pull/214', 'Fix race in tab sync · Pull Request #214'),
    t('https://github.com/acme/app/pull/214', 'Fix race in tab sync · Pull Request #214'),
    t('https://github.com/acme/app/pull/214', 'Fix race in tab sync · Pull Request #214'),
    t('https://github.com/acme/app/pull/214#discussion', 'Fix race in tab sync · Pull Request #214'),
    t('https://stackoverflow.com/q/1', 'How to debounce tab events?'),
    t('https://stackoverflow.com/q/2', 'chrome.tabs.onUpdated fires twice'),
    t('https://stackoverflow.com/q/3', 'Borrow checker vs closures'),
    t('https://developer.mozilla.org/docs/map', 'Array.prototype.map() · MDN'),
    t('https://developer.mozilla.org/docs/promise', 'Promise · MDN'),
    t('https://old.example/article', 'That article you meant to read', { lastAccessed: now - 4 * DAY }),
    t('https://old.example/recipe', 'Soup recipe from last week', { lastAccessed: now - 6 * DAY }),
    t('https://app.example/home', 'Your work app', { active: true }),
  ];
}
