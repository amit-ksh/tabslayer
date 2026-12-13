// Engine smoke test: a full practice battle with no browser, plus parser checks.
import assert from 'node:assert/strict';
import { classify, toBattleTabs, buildManifest, normalizeUrl, cleanTitle } from '../lib/intel';
import * as engine from '../lib/engine';
import { practiceTabs } from '../lib/practice';
import { templateProgram } from '../lib/ai';
import { extractNames } from '../ui/library';
import type { Profile } from '../lib/types';

const profile: Profile = { onboarded: true, privacy: 'titles', difficulty: 'adventurer', scope: 'window', xp: 0, battles: 0, relics: [] };
const { tabs, packs } = classify(toBattleTabs(practiceTabs()));
console.log('packs:', packs.map((p) => `${p.id}(${p.tabIds.length})`).join(' '));
assert.equal(packs[0]?.id, 'pack_dup', 'duplicates make a boss');
assert.equal(packs[0]?.tabIds.length, 3, 'keeps one copy open');
assert.ok(!packs.some((p) => p.tabIds.some((id) => tabs.find((t) => t.id === id)?.active && p.id === 'pack_dup')), 'active copy never in boss');

const manifest = buildManifest(Object.fromEntries(tabs.map((t) => [t.id, t])), packs, 'window', 'titles');
assert.ok(!JSON.stringify(manifest).includes('https://'), 'no URLs in manifest');
assert.equal(buildManifest(Object.fromEntries(tabs.map((t) => [t.id, t])), packs, 'window', 'domains').packs[0]?.titles.length, 0, 'domains-only sends no titles');
assert.equal(normalizeUrl('https://a.com/x/?utm_source=z&b=2#h'), 'https://a.com/x?b=2');
assert.equal(cleanTitle('(3) Inbox - me@mail.com', 'mail.com'), 'Inbox -');

let b = engine.newBattle({ tabs, packs, profile, practice: true, title: 'Training' });
const program = templateProgram(b);
const names = extractNames(program);
assert.equal(Object.keys(names).length, packs.length, 'template names every pack');

// AI-shaped program with a bad pack id: parser keeps the good ones.
const aiNames = extractNames(`root = Arena("X", [a, z], o, boss)
boss = BossCard("pack_dup", "Merge Hydra", "Heads.")
a = EnemyCard("pack_audio", "Lo-fi Siren", "La la.")
z = EnemyCard("pack_nope", "Fake", "Not real.")
o = Oracle("Silence it.", "silence", "pack_audio")`);
assert.equal(aiNames.pack_dup, 'Merge Hydra');
assert.equal(aiNames.pack_audio, 'Lo-fi Siren');

// Rules: hibernate refuses a singing pack; silence works; archive never takes the active tab.
assert.equal(engine.validate(b, 'hibernate', 'pack_audio').ok, false);
assert.equal(engine.validate(b, 'silence', 'pack_qa').ok, false);

let guard = 0;
while (!b.outcome && guard++ < 40) {
  const s = engine.suggest(b);
  if (!s) {
    b = engine.rest(b);
    continue;
  }
  const check = engine.validate(b, s.spell, s.packId);
  assert.ok(check.ok);
  if (check.ok) {
    assert.ok(check.tabs.every((t) => !(s.spell === 'archive' && t.active)), 'archive never closes the active tab');
    b = engine.applyCast(b, s.spell, s.packId, check.tabs.map((t) => t.id), names);
  }
}
for (const l of b.log) console.log(`  T${l.turn} ${l.text}`);
console.log('outcome:', b.outcome, '| focus', b.focus, '| stats', JSON.stringify(b.stats), '| xp', engine.xpFor(b), '| relics', engine.relicsWon({ ...b, practice: false }, []));
assert.equal(b.outcome, 'victory', 'the hint-following player wins an adventurer practice battle');
console.log('ALL CHECKS PASSED');
