// Captures the 5 submission screenshots (1280x800, PNG) from the production build.
// Usage: npm run build && node scripts/screenshots.mjs
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPreview } from './lib/server.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'submission/shots');
mkdirSync(outDir, { recursive: true });

const server = await startPreview(4173);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);

async function check(text) {
  await page.locator('#working').fill(text);
  await page.locator('#check-btn').click();
  await wait(150);
}

try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForSelector('.brand-name');

  // --- seed a realistic profile: 4 sessions, 2 follow-ups answered correctly
  await check('1/2 + 1/3\n2/5');
  await page.locator('#fu-input').fill('3/4');
  await page.locator('#fu-btn').click();
  await check('Percentage increase = 10/50 × 100\n= 10/60 × 100\n= 16.67%');
  await check('2 + 3 × 4\n2 + 12\n14');
  await check('4x + 5 = 25\n4x = 20\nx = 7');
  await page.locator('#fu-input').fill('42');
  await page.locator('#fu-btn').click();
  await wait(120);

  // --- 01 student input: clean input state (clear the previous result), typed working, topic chosen
  await page.locator('.tabs .tab[data-tab="check"]').click();
  await page.locator('#clear-btn').click();
  await page.locator('#topic').selectOption('linear-equations');
  await page.locator('#working').fill('5x - 7 = 18\n5x = 18 - 7\n5x = 11\nx = 2.2');
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(150);
  await page.screenshot({ path: resolve(outDir, '01-student-input.png') });
  console.log('01-student-input.png');

  // --- 02 first wrong step: verdict, steps with the first wrong line marked, diagnosis
  await page.locator('#check-btn').click();
  await wait(400);
  await page.evaluate(() => document.querySelector('[data-testid="result-bad"]').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -70));
  await wait(200);
  await page.screenshot({ path: resolve(outDir, '02-first-wrong-step.png') });
  console.log('02-first-wrong-step.png');

  // --- 03 follow-up check: hint open, correct answer accepted, feedback visible
  await page.locator('#fu-hint-toggle').click();
  await page.locator('#fu-input').fill('x = 5');
  await page.locator('#fu-btn').click();
  await wait(250);
  await page.evaluate(() => document.querySelector('#followup').scrollIntoView({ block: 'center' }));
  await wait(200);
  await page.screenshot({ path: resolve(outDir, '03-followup-check.png') });
  console.log('03-followup-check.png');

  // --- 04 dashboard
  await page.locator('.tabs .tab[data-tab="dashboard"]').click();
  await wait(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(150);
  await page.screenshot({ path: resolve(outDir, '04-dashboard.png') });
  console.log('04-dashboard.png');

  // --- 05 teacher class view
  await page.locator('.tabs .tab[data-tab="teacher"]').click();
  await page.locator('#class-name').fill('Class 8B');
  await page.locator('#class-create').click();
  await page.locator('#sample-btn').click();
  await wait(350);
  await page.evaluate(() => document.querySelector('[data-testid="class-detail"]').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -80));
  await wait(250);
  await page.screenshot({ path: resolve(outDir, '05-teacher-class-view.png') });
  console.log('05-teacher-class-view.png');
} finally {
  await browser.close();
  server.stop();
}
