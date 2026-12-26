// Records the 2-3 minute silent demo walkthrough with large on-screen captions,
// then converts it to H.264 MP4 at 1280x720.
// Usage: npm run build && node scripts/video.mjs
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPreview } from './lib/server.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = resolve(root, 'scripts/tmp/video-raw');
const outFile = resolve(root, 'submission/steplens-demo.mp4');
rmSync(rawDir, { recursive: true, force: true });
mkdirSync(rawDir, { recursive: true });
mkdirSync(resolve(root, 'submission'), { recursive: true });

const SPEED = Number(process.env.SPEED || 1.25);

const server = await startPreview(4173);
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  recordVideo: { dir: rawDir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(Math.round(ms * SPEED));

const OVERLAY_CSS = `
  #sl-cap, #sl-title { font-family: 'DejaVu Sans', system-ui, Arial, sans-serif; }
  #sl-cap {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 99998;
    background: rgba(17, 20, 40, 0.94); color: #fff;
    font-size: 25px; line-height: 1.35; font-weight: 600;
    padding: 18px 34px 20px 34px; box-sizing: border-box; pointer-events: none;
    border-top: 4px solid #818cf8; min-height: 84px; letter-spacing: 0.1px;
  }
  #sl-title {
    position: fixed; inset: 0; z-index: 99999; pointer-events: none;
    background: linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #4338ca 100%);
    color: #fff; display: none; flex-direction: column; justify-content: center;
    padding: 70px 90px; box-sizing: border-box; text-align: left;
  }
  #sl-title.on { display: flex; }
  #sl-title .t-kicker { font-size: 24px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #a5f3fc; margin-bottom: 22px; }
  #sl-title h1 { font-size: 112px; line-height: 1; margin: 0 0 22px 0; font-weight: 800; letter-spacing: -0.02em; }
  #sl-title .t-tag { font-size: 40px; line-height: 1.28; font-weight: 700; margin: 0 0 22px 0; max-width: 1060px; }
  #sl-title .t-big { font-size: 58px; line-height: 1.18; font-weight: 800; margin: 0 0 24px 0; max-width: 1080px; }
  #sl-title .t-small { font-size: 27px; line-height: 1.5; color: #dbe2ff; margin: 8px 0 0 0; }
  #sl-badge { position: fixed; right: 20px; bottom: 98px; z-index: 99997; background: #a5f3fc; color: #1e1b4b; font: 700 16px 'DejaVu Sans', sans-serif; padding: 5px 12px; border-radius: 999px; opacity: 0.92; pointer-events: none; }
`;

async function injectOverlay() {
  await page.evaluate((css) => {
    if (!document.getElementById('sl-style')) {
      const st = document.createElement('style');
      st.id = 'sl-style';
      st.textContent = css;
      document.head.appendChild(st);
    }
    if (!document.getElementById('sl-cap')) {
      const cap = document.createElement('div');
      cap.id = 'sl-cap';
      cap.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cap);
    }
    if (!document.getElementById('sl-title')) {
      const t = document.createElement('div');
      t.id = 'sl-title';
      t.setAttribute('aria-hidden', 'true');
      document.body.appendChild(t);
    }
    if (!document.getElementById('sl-badge')) {
      const b = document.createElement('div');
      b.id = 'sl-badge';
      b.textContent = 'ConstructEd 2026';
      document.body.appendChild(b);
    }
  }, OVERLAY_CSS);
}

async function cap(text) {
  await injectOverlay();
  await page.evaluate((t) => {
    const el = document.getElementById('sl-cap');
    if (el) el.textContent = t;
  }, text);
}

async function title(html) {
  await injectOverlay();
  await page.evaluate((h) => {
    const t = document.getElementById('sl-title');
    t.innerHTML = h;
    t.classList.add('on');
  }, html);
  await page.evaluate(() => {
    const c = document.getElementById('sl-cap');
    if (c) c.textContent = '';
  });
}

async function hideTitle() {
  await page.evaluate(() => document.getElementById('sl-title')?.classList.remove('on'));
}

async function scrollToResult() {
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="result-bad"]');
    if (el) {
      el.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -72);
    }
  });
}

try {
  await page.goto(server.url, { waitUntil: 'load' });
  await page.waitForSelector('.brand-name');
  await wait(400);

  // ------------------------------------------------------------ 1. title cards
  await title(`
    <div class="t-kicker">ConstructEd 2026 · Understand and Diagnose</div>
    <h1>StepLens</h1>
    <p class="t-tag">Finds the first wrong line in a student's maths working and names the mistake.</p>
    <p class="t-small">A free, offline Progressive Web App for students in classes 6 to 10 and their teachers.</p>`);
  await cap('ConstructEd 2026 · App / software track · Built solo by Udipta Patgiri (13+), with AI assistant help, disclosed in the write-up.');
  await wait(5200);

  await title(`
    <div class="t-kicker">The problem</div>
    <p class="t-big">Students make the same mistakes silently.</p>
    <p class="t-tag">A wrong answer shows the last line. It does not show the first wrong step. A teacher with thirty books sees thirty answers, not thirty misconceptions.</p>`);
  await cap('StepLens finds the first wrong line, names the misconception, and asks one question to check the fix.');
  await wait(6200);

  // ------------------------------------------------------------ 2. student input + diagnosis
  await hideTitle();
  await injectOverlay();
  await cap('A student types the working, one step per line. The topic is detected automatically.');
  await page.locator('#working').click();
  await page.keyboard.type('5x - 7 = 18\n5x = 18 - 7\n5x = 11\nx = 2.2', { delay: 55 });
  await wait(1400);
  await cap('Press "Check my working".');
  await wait(700);
  await page.locator('#check-btn').click();
  await wait(600);
  await scrollToResult();
  await cap('Line 2 is the first wrong line. Line 1 is correct. Lines after it are not judged yet.');
  await wait(4600);
  await cap('StepLens names the misconception: sign error when moving a term across the equals sign.');
  await wait(4800);
  await cap('A hint is one click away...');
  await page.locator('#hint-toggle').click();
  await wait(2400);
  await page.evaluate(() => {
    const el = document.querySelector('.correction');
    if (el) el.scrollIntoView({ block: 'center' });
  });
  await cap('...and a short worked correction shows the right moves.');
  await wait(3000);

  // ------------------------------------------------------------ 3. follow-up check
  await page.evaluate(() => document.querySelector('#followup').scrollIntoView({ block: 'center' }));
  await wait(300);
  await cap('Quick check: one practice question on the same misconception.');
  await wait(1500);
  await page.locator('#fu-input').click();
  await page.keyboard.type('x = 5', { delay: 130 });
  await wait(900);
  await cap('The answer is checked live.');
  await page.locator('#fu-btn').click();
  await wait(900);
  await cap('Correct. The misconception is now marked as reviewed on the student dashboard.');
  await wait(3200);

  // ------------------------------------------------------------ 4. two more sessions, then dashboard
  await page.evaluate(() => window.scrollTo(0, 0));
  await cap('Two more checks are saved: fractions, and a percentage problem.');
  await page.locator('#examples [data-ex="3"]').click();
  await wait(500);
  await page.locator('#check-btn').click();
  await wait(800);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('#examples [data-ex="4"]').click();
  await wait(500);
  await page.locator('#check-btn').click();
  await wait(800);
  await cap('Everything is saved on the device. No account, no internet.');
  await wait(1800);
  await page.locator('.tabs .tab[data-tab="dashboard"]').click();
  await wait(500);
  await cap('The dashboard shows sessions, mistakes per topic, the most common misconceptions and a daily streak.');
  await wait(5200);
  await page.evaluate(() => document.querySelector('[data-testid="review-list"]')?.scrollIntoView({ block: 'center' }));
  await cap('The "review these" list keeps a misconception until the student proves the fix.');
  await wait(3600);

  // ------------------------------------------------------------ 5. teacher view
  await page.locator('.tabs .tab[data-tab="teacher"]').click();
  await wait(500);
  await cap('Teachers create a class code on their own device. There is no server.');
  await wait(1400);
  await page.locator('#class-name').click();
  await page.keyboard.type('Class 8B', { delay: 70 });
  await page.locator('#class-create').click();
  await wait(700);
  await cap('Students share their sessions as JSON. They can copy it from their dashboard.');
  await wait(1500);
  await page.locator('#sample-btn').click();
  await wait(700);
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="class-detail"]');
    if (el) {
      el.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -72);
    }
  });
  await cap('The class view counts each misconception, shows how many students have it, and suggests the next lesson.');
  await wait(5600);

  // ------------------------------------------------------------ 6. benchmark
  await page.locator('.tabs .tab[data-tab="about"]').click();
  await wait(500);
  await page.evaluate(() => document.querySelector('#bench-run')?.scrollIntoView({ block: 'center' }));
  await cap('How accurate is it? A labelled benchmark of 40 samples runs right here in the browser.');
  await wait(2600);
  await page.locator('#bench-run').click();
  await wait(1000);
  await cap('40 of 40 first wrong lines, and 40 of 40 misconceptions, on samples written for this project.');
  await wait(5000);
  await page.evaluate(() => {
    const el = document.querySelector('#bench-out')?.parentElement;
    if (el) el.scrollIntoView({ block: 'start' });
    window.scrollBy(0, 120);
  });
  await cap('The limits are written next to the numbers. Real student work will score lower. StepLens checks steps; it does not read the word problem.');
  await wait(5200);

  // ------------------------------------------------------------ 7. offline
  await cap('Now switch off the internet and reload.');
  await wait(1200);
  await context.setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await wait(900);
  await injectOverlay();
  await cap('StepLens loads from the cache. No network. No account. No server.');
  await wait(1600);
  await page.locator('.tabs .tab[data-tab="check"]').click();
  await wait(400);
  await page.locator('#working').fill('3(x + 4) - 2x\n3x + 4 - 2x\nx + 4');
  await page.locator('#check-btn').click();
  await wait(700);
  await scrollToResult();
  await cap('Even offline, it finds the first wrong line: line 2, multiplied before opening the bracket.');
  await wait(4200);
  await context.setOffline(false);

  // ------------------------------------------------------------ 8. end card
  await title(`
    <div class="t-kicker">ConstructEd 2026 · Understand and Diagnose</div>
    <h1>StepLens</h1>
    <p class="t-tag">Find the first wrong step.</p>
    <p class="t-small">Live app: udworld5-svg.github.io/steplens<br>Code: github.com/udworld5-svg/steplens</p>
    <p class="t-small">Free · offline PWA · no account · AI assistant help disclosed in the write-up</p>`);
  await wait(5500);
} finally {
  await context.close();
  const videoPath = await page.video().path();
  await browser.close();
  console.log('raw video:', videoPath);
  execFileSync(
    'ffmpeg',
    ['-y', '-i', videoPath, '-vf', 'scale=1280:720:flags=lanczos,fps=25', '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile],
    { stdio: 'inherit' },
  );
  server.stop();
  const size = statSync(outFile).size;
  console.log('wrote', outFile, (size / (1024 * 1024)).toFixed(2) + ' MB');
}
