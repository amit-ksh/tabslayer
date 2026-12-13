// Records the demo: a real Chromium window with real tabs (left) and the TABSLAYER panel (right),
// captured from the screen with ffmpeg. `--dry` runs the same battle headless with no recording.
// Writes raw.mp4 and captions.json (caption text with start/end seconds) to demo/out/.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { Page } from 'playwright';
import { launch } from './harness';

const DRY = process.argv.includes('--dry');
const PREFLIGHT = process.argv.includes('--preflight'); // grab one test frame, no battle
const OUT = new URL('./out/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const path = (f: string) => new URL(f, OUT).pathname.replace(/^\/([A-Z]:)/, '$1');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Layout in Windows layout pixels (1920x1080 at 125% = 1536x864).
const SCREEN = { w: 1536, h: 864 };
const PANEL_W = 400;

const demo = await launch({ headless: DRY, onboarded: true, scope: DRY ? 'window' : 'all', windowArgs: DRY ? [] : ['--window-position=0,0', `--window-size=${SCREEN.w - PANEL_W},${SCREEN.h}`] });
let panel: Page = demo.panel;
if (!DRY) {
  // Put the game in its own side-panel-sized window on the right.
  const sw = demo.context.serviceWorkers()[0]!;
  const popup = demo.context.waitForEvent('page');
  await sw.evaluate(
    ([w, h, pw]) => chrome.windows.create({ url: chrome.runtime.getURL('/sidepanel.html'), type: 'popup', left: w - pw, top: 0, width: pw, height: h }),
    [SCREEN.w, SCREEN.h, PANEL_W] as const,
  );
  panel = await popup;
  await demo.panel.close();
  await demo.context.pages()[0]!.bringToFront();
  await sw.evaluate(async () => {
    const wins = await chrome.windows.getAll();
    for (const w of wins) if (w.id !== undefined) await chrome.windows.update(w.id, { focused: true, state: 'normal' });
  });
  await wait(800);
  const ps = new URL('./place-windows.ps1', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
  console.log(execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps], { encoding: 'utf8' }).trim());
  await wait(800);
}
panel.on('pageerror', (e) => console.log('[pageerror]', e.message));
await panel.getByText('ENTER THE DUNGEON').waitFor({ timeout: 20_000 });
await wait(1500);

let ffmpeg: ReturnType<typeof spawn> | undefined;
if (!DRY) {
  // Physical pixels; the bottom strip (taskbar) is left out.
  const grab = ['-f', 'gdigrab', '-framerate', '30', '-draw_mouse', '1', '-offset_x', '0', '-offset_y', '0', '-video_size', '1920x1016', '-i', 'desktop'];
  if (PREFLIGHT) {
    spawn('ffmpeg', ['-y', ...grab, '-frames:v', '1', path('preflight.png')], { stdio: 'ignore' });
    await wait(4000);
    await demo.close();
    process.exit(0);
  }
  ffmpeg = spawn('ffmpeg', ['-y', ...grab, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p', path('raw.mp4')], { stdio: ['pipe', 'ignore', 'ignore'] });
  await wait(1200);
}
const t0 = Date.now();
const now = () => (Date.now() - t0) / 1000;
const captions: { text: string; start: number; end?: number }[] = [];
const caption = (text: string) => {
  const last = captions[captions.length - 1];
  if (last && last.end === undefined) last.end = now();
  captions.push({ text, start: now() });
  console.log(`${now().toFixed(1)}s  ${text}`);
};

const pick = async (spellKey: string, card: string) => {
  await panel.keyboard.press(spellKey);
  await wait(500);
  const target = panel.locator(`section[aria-label="Enemies"] button[aria-label*="${card}"]`).first();
  if (!(await target.count())) return false;
  await target.click();
  return true;
};

try {
  caption('Your real Chrome tabs are the monsters.');
  await wait(3500);
  await panel.getByText('ENTER THE DUNGEON').click();
  caption('Only site names and cleaned titles go to the AI. It streams back OpenUI Lang.');
  await panel.getByText('FOCUS', { exact: true }).waitFor({ timeout: 40_000 });
  caption('OpenUI renders the arena. The game engine owns every number.');
  await wait(3500);

  if (await pick('1', 'playing')) {
    caption('Silence: the real tab is muted.');
    await wait(3000);
  }
  if (await pick('4', 'boss')) {
    caption('Archive asks first, bookmarks every tab, then closes it.');
    await panel.getByRole('dialog').waitFor();
    await wait(2500);
    await panel.getByRole('button', { name: /BANISH/ }).click();
    await wait(3000);
  }
  if (await pick('3', 'Goblin')) {
    caption('Portal: a real Chrome tab group.');
    await wait(3000);
  }
  caption('The Oracle suggests a move. You decide.');
  for (let i = 0; i < 30; i++) {
    if (await panel.getByText('RETURN TO CAMP').count()) break;
    const cast = panel.getByRole('button', { name: 'Cast' });
    if (await cast.count()) {
      await cast.click();
      await wait(400);
      if (await panel.getByRole('dialog').count()) {
        await wait(900);
        await panel.getByRole('button', { name: /BANISH/ }).click();
      }
    } else {
      await panel.getByText(/^Rest/).click();
    }
    await wait(1300);
  }
  await panel.getByText('RETURN TO CAMP').waitFor({ timeout: 20_000 });
  caption('Victory: XP, loot, and a chronicle written by the AI.');
  await panel.getByText('The scribe is writing...').waitFor({ state: 'detached', timeout: 20_000 }).catch(() => {});
  await wait(4500);
  captions[captions.length - 1]!.end = now();
  if (DRY) await panel.screenshot({ path: path('dry-end.png') });
} finally {
  if (ffmpeg) {
    ffmpeg.stdin?.write('q');
    await new Promise((r) => ffmpeg!.on('exit', r));
  }
  writeFileSync(path('captions.json'), JSON.stringify(captions, null, 2));
  await demo.close();
}
console.log(DRY ? 'dry run done' : `recorded ${now().toFixed(0)}s`);
