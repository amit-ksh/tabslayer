// Shared demo harness: Chromium with the real unpacked extension, a realistic tab set, and the
// side panel page opened at side-panel size. Used by shots.ts (screenshots) and record.ts (video).
import { chromium, type BrowserContext, type Page } from 'playwright';
import { createServer, type Server } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXT = fileURLToPath(new URL('../extension/.output/chrome-mv3', import.meta.url));

/** A local page that plays a soft tone, so Chrome marks its tab as audible (the Siren). */
export function startAudioServer(port = 8790): Server {
  const html = `<!doctype html><title>lofi beats to debug to · radio</title>
<body style="background:#1d1630;color:#efe;font:24px system-ui;display:grid;place-items:center;height:100vh">
<div>♫ lofi beats to debug to</div>
<script>
const ctx = new AudioContext();
function note(f, t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = 0.02; o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.45); }
function loop() { const t = ctx.currentTime; [220, 277, 330, 277].forEach((f, i) => note(f, t + i * 0.5)); }
loop(); setInterval(loop, 2000);
</script></body>`;
  return createServer((_, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(html)).listen(port);
}

// Sites that load for automated browsers (no bot checks), chosen to fill several packs.
export const DEMO_TABS = [
  'https://github.com/thesysdev/openui/pull/1',
  'https://github.com/thesysdev/openui/pull/1',
  'https://github.com/thesysdev/openui/pull/1',
  'https://github.com/thesysdev/openui/pull/1',
  'http://localhost:8790/lofi',
  'https://news.ycombinator.com/item?id=8863',
  'https://news.ycombinator.com/item?id=1',
  'https://news.ycombinator.com/',
  'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map',
  'https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API',
  'https://developer.chrome.com/docs/extensions/reference/api/tabs',
  'https://docs.python.org/3/library/asyncio.html',
  'https://duckduckgo.com/?q=how+to+close+tabs+without+losing+them',
  'https://www.bing.com/search?q=chrome+tab+groups+api',
  'https://github.com/thesysdev/openui',
  'https://www.burnthechat.com/',
];

export interface Demo {
  context: BrowserContext;
  panel: Page;
  extensionId: string;
  close(): Promise<void>;
}

export async function launch(opts: { headless: boolean; recordDir?: string; onboarded?: boolean; scope?: 'window' | 'all'; windowArgs?: string[] }): Promise<Demo> {
  const server = startAudioServer();
  const profile = mkdtempSync(join(tmpdir(), 'tabslayer-demo-'));
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: opts.headless,
    viewport: null,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--autoplay-policy=no-user-gesture-required', ...(opts.windowArgs ?? [])],
    recordVideo: opts.recordDir ? { dir: opts.recordDir, size: { width: 400, height: 800 } } : undefined,
  });
  let [sw] = context.serviceWorkers();
  sw ??= await context.waitForEvent('serviceworker');
  const extensionId = sw.url().split('/')[2]!;

  // Real tabs: load them all, then make the first copy of the pull request the one in focus.
  const first = context.pages()[0] ?? (await context.newPage());
  await first.goto(DEMO_TABS[0]!, { waitUntil: 'commit' }).catch(() => {});
  for (const url of DEMO_TABS.slice(1)) {
    const p = await context.newPage();
    await p.goto(url, { waitUntil: 'commit', timeout: 20_000 }).catch(() => {});
  }
  await first.bringToFront();
  await new Promise((r) => setTimeout(r, 4000)); // let titles, favicons and audio settle

  const panel = await context.newPage();
  await panel.setViewportSize({ width: 400, height: 800 });
  await panel.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  if (opts.onboarded) {
    await panel.evaluate(async (scope) => {
      // @ts-expect-error chrome is the extension global
      await chrome.storage.local.set({ profile: { onboarded: true, privacy: 'titles', difficulty: 'adventurer', scope, xp: 340, battles: 3, relics: [] } });
    }, opts.scope ?? 'window');
    await panel.reload();
  }
  return {
    context,
    panel,
    extensionId,
    async close() {
      await context.close();
      server.close();
    },
  };
}
