// Renders public/icon.svg to the PNG icons used by the PWA manifest.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(resolve(root, 'public/icon.svg'), 'utf8');

const browser = await chromium.launch();
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<html><body style="margin:0;background:#3730a3"><div style="width:${size}px;height:${size}px">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div></body></html>`,
  );
  const buf = await page.screenshot({ type: 'png' });
  writeFileSync(resolve(root, `public/icon-${size}.png`), buf);
  await page.close();
  console.log(`public/icon-${size}.png written (${buf.length} bytes)`);
}
await browser.close();
