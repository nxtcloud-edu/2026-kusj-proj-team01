import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const targetArg = process.argv.slice(2).find((arg) => arg.startsWith('--target='));
const seasonArg = process.argv.slice(2).find((arg) => arg.startsWith('--season='));
const target = targetArg ? targetArg.slice('--target='.length) : 'banner';
const season = seasonArg ? Math.max(1, Math.min(4, Number(seasonArg.slice('--season='.length)))) : 1;
const port = process.env.VISUAL_PORT || '4180';
const url = `http://localhost:${port}/index.html?${target}Test=1${target === 'banner' ? `&bannerSeason=${season}` : ''}`;
const out = resolve('test-artifacts/visual-check', target);
mkdirSync(out, { recursive: true });

let pw;
try { pw = await import('playwright'); } catch (error) {
  console.error('Playwright is not installed; run npm install --save-dev playwright and retry.');
  console.error(error.message); process.exit(2);
}
const browser = await pw.chromium.launch({ headless: true });
const consoleErrors = [];
const shots = [];
async function setup(page) {
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', e => consoleErrors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(750);
  await page.locator('#startBtn').click();
  await page.locator('#confirmStudent').click();
  await page.locator('.story-skip').click();
  await page.waitForTimeout(250);
}
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await setup(page); const path = join(out, `${target}-season-${season}.png`); await page.screenshot({ path }); shots.push(path); await page.close();
console.log(JSON.stringify({ url, screenshots: shots, consoleErrors }));
await browser.close();
