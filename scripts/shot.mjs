// Screenshot pages with the locally installed Chrome (no browser download).
// usage: node scripts/shot.mjs <url> <out.png> [width] [height] [waitMs] [--canvas]
import { chromium } from 'playwright-core';

const [url, out, w = '393', h = '852', wait = '2500', ...flags] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(+wait);
if (flags.includes('--canvas')) await page.locator('canvas').first().screenshot({ path: out });
else await page.screenshot({ path: out, fullPage: flags.includes('--full') });
console.log(logs.join('\n') || 'no console errors');
await browser.close();
