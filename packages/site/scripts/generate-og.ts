import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { faviconSvg, ogHtml } from '../src/content/og';

const root = join(import.meta.dirname, '..');
const html = ogHtml();
const sha256 = (data: string | Buffer) =>
  createHash('sha256').update(data).digest('hex');

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
const png = await page.screenshot({ type: 'png' });
await browser.close();
writeFileSync(join(root, 'public/og.png'), png);

writeFileSync(
  join(root, 'scripts/og.hash'),
  `${sha256(html)}\n${sha256(png)}\n`,
);
writeFileSync(join(root, 'public/favicon.svg'), faviconSvg());
console.log('Wrote public/og.png, scripts/og.hash and public/favicon.svg');
