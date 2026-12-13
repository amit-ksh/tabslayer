// Screenshots of every screen, with real tabs and the live AI, for design review.
import { mkdirSync } from 'node:fs';
import { launch } from './harness';

const out = new URL('./shots/', import.meta.url);
mkdirSync(out, { recursive: true });
const shot = (name: string) => new URL(`${name}.png`, out).pathname.replace(/^\/([A-Z]:)/, '$1');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const demo = await launch({ headless: true });
const { panel } = demo;
panel.on('console', (m) => m.type() === 'error' && console.log('[panel error]', m.text()));
try {
  await panel.getByText('WELCOME, SLAYER').waitFor();
  await panel.screenshot({ path: shot('1-onboarding') });
  await panel.getByText('Skip to my real tabs').click();
  await panel.getByText('ENTER THE DUNGEON').waitFor();
  await wait(800);
  await panel.screenshot({ path: shot('2-title') });
  await panel.getByText('ENTER THE DUNGEON').click();
  await panel.getByText('SUMMONING').waitFor();
  await wait(1200);
  await panel.screenshot({ path: shot('3-summoning') });
  await panel.getByText('FOCUS', { exact: true }).waitFor({ timeout: 40_000 });
  await wait(1000);
  await panel.screenshot({ path: shot('4-arena') });
  await panel.keyboard.press('1');
  await wait(400);
  await panel.screenshot({ path: shot('5-arena-silence') });
  await panel.keyboard.press('4');
  await wait(300);
  const boss = panel.locator('button[aria-label*="boss"]');
  if (await boss.count()) {
    await boss.first().click();
    await wait(500);
    await panel.screenshot({ path: shot('6-confirm') });
    await panel.getByRole('button', { name: /BANISH/ }).click();
    await wait(1500);
  }
  await panel.screenshot({ path: shot('7-after-archive') });
  // Finish quickly: leave the battle to see the end screen.
  await panel.getByText('Leave battle').click();
  await panel.getByText('RETURN TO CAMP').waitFor({ timeout: 10_000 });
  await wait(4000);
  await panel.screenshot({ path: shot('8-end') });
  console.log('shots done');
} finally {
  await demo.close();
}
