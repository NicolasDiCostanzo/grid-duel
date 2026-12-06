import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { en as game } from '@game/client/src/i18n/en';
import { describe, expect, it } from 'vitest';
import { builtFiles, distDir, parse, readBuilt } from '../test/built';
import { contentPages } from '../test/fixtures/pages';
import { originalWords } from '../test/fixtures/content';
import { faviconSvg, ogHtml } from './content/og';
import { t } from './i18n';

const siteDir = join(import.meta.dirname, '..');
const png = readFileSync(join(siteDir, 'public/og.png'));
const sha256 = (data: string | Buffer) =>
  createHash('sha256').update(data).digest('hex');
const [html, pngHash] = readFileSync(join(siteDir, 'scripts/og.hash'), 'utf8')
  .trim()
  .split('\n');
const recorded = { html, png: pngHash };

describe('the HTML the Open Graph image is made from', () => {
  const html = ogHtml();

  it('shows the product name and the tagline from the translations', () => {
    expect(html).toContain(game.product.name);
    expect(html).toContain(t('meta.ogTagline'));
  });

  it('takes its colours from the design tokens', () => {
    const tokens = readFileSync(
      join(siteDir, '../client/src/styles/tokens.css'),
      'utf8',
    );
    for (const name of [
      'color-bg',
      'color-text',
      'color-player',
      'color-opponent',
    ]) {
      const value = tokens.match(new RegExp(`--${name}:\\s*(#[0-9a-f]+)`))?.[1];
      expect(value).toBeDefined();
      expect(html).toContain(`--${name}:${value}`);
    }
  });

  it('draws the four placeholder shapes of the game and nothing else', () => {
    expect(html.match(/<svg/g)).toHaveLength(4);
    expect(html).not.toMatch(/<img|url\(|@import|https?:\/\/(?!www\.w3\.org)/);
  });

  it('uses none of the original names', () => {
    const text = html
      .replace(/<style[\s\S]*?<\/style>/g, '')
      .replace(/<[^>]+>/g, ' ');
    for (const word of originalWords) {
      expect(text).not.toMatch(new RegExp(`\\b${word.replace('+', '\\+')}\\b`));
    }
  });
});

describe('public/og.png', () => {
  it('is a PNG of 1200 by 630 pixels', () => {
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  it('is light enough to share', () => {
    expect(png.length).toBeLessThan(300_000);
  });

  it('is up to date with the tokens and the translations it is made from', () => {
    expect(sha256(ogHtml())).toBe(recorded.html);
  });

  it('is the image that was generated, byte for byte', () => {
    expect(sha256(png)).toBe(recorded.png);
  });

  it('is published at the root of the site', () => {
    expect(builtFiles()).toContain('og.png');
    expect(readFileSync(join(distDir, 'og.png')).equals(png)).toBe(true);
  });
});

describe('public/favicon.svg', () => {
  const file = readFileSync(join(siteDir, 'public/favicon.svg'), 'utf8');

  it('is what the tokens give: a circle for one side and a diamond for the other', () => {
    expect(file).toBe(faviconSvg());
    expect(file).toContain('<circle');
    expect(file).toContain('<path');
    expect(file.length).toBeLessThan(1000);
  });

  it('is published and linked from every content page', () => {
    expect(builtFiles()).toContain('favicon.svg');
    for (const page of contentPages) {
      const link = parse(readBuilt(page)).querySelector('link[rel="icon"]');
      expect(link?.getAttribute('href')).toBe('/favicon.svg');
      expect(link?.getAttribute('type')).toBe('image/svg+xml');
    }
  });
});
