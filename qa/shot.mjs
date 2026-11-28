// Usage: node qa/shot.mjs <w> <h> <out.png> [waitMs] [script.js]
import { chromium } from 'playwright-core';
const [w, h, out, wait = '4500', extra] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto('http://localhost:5178/');
await page.waitForTimeout(+wait);
if (extra) { const fn = (await import(extra)).default; await fn(page); }
await page.screenshot({ path: out });
const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: innerWidth, ih: innerHeight }));
console.log(JSON.stringify(overflow));
console.log(errs.slice(0, 15).join('\n'));
await browser.close();
