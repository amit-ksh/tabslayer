// Opt-in live check (spends a little Nebius credit): practice manifest -> backend -> parse.
import { classify, toBattleTabs, buildManifest } from '../lib/intel';
import { practiceTabs } from '../lib/practice';
import { extractNames } from '../ui/library';
const url = process.env.BACKEND ?? 'http://localhost:8787';
const { tabs, packs } = classify(toBattleTabs(practiceTabs()));
const manifest = buildManifest(Object.fromEntries(tabs.map((t) => [t.id, t])), packs, 'window', 'titles');
const t0 = Date.now();
const res = await fetch(`${url}/encounter`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(manifest) });
const program = await res.text();
console.log(`status ${res.status} in ${Date.now() - t0} ms\n${program}\n`);
const names = extractNames(program);
const missing = packs.filter((p) => !names[p.id]).map((p) => p.id);
console.log('named:', names, '\nmissing:', missing.length ? missing : 'none');
const c = await fetch(`${url}/chronicle`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ outcome: 'victory', turns: 8, stats: { archived: 3, grouped: 1, asleep: 8, silenced: 1 }, defeated: Object.values(names).map((name, i) => ({ name, fate: ['silenced', 'archived', 'put to sleep', 'put to sleep', 'grouped', 'put to sleep'][i] ?? 'put to sleep' })), groups: ['Misc'] }) });
console.log('\nchronicle:', c.status, await c.text());
