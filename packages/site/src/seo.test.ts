import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { en as game } from '@game/client/src/i18n/en';
import { describe, expect, it } from 'vitest';
import { distDir, parse, readBuilt } from '../test/built';
import { SITE, contentPages, pageUrl } from '../test/fixtures/pages';

const jsonLd = (page: string): unknown[] =>
  [
    ...parse(readBuilt(page)).querySelectorAll(
      'script[type="application/ld+json"]',
    ),
  ].map((script) => JSON.parse(script.textContent ?? 'null'));

describe('the structured data of the home page', () => {
  const [data] = jsonLd('en/index.html') as Record<string, unknown>[];
  const document = parse(readBuilt('en/index.html'));

  it('is one VideoGame that is also a WebApplication', () => {
    expect(jsonLd('en/index.html')).toHaveLength(1);
    expect(data?.['@context']).toBe('https://schema.org');
    expect(data?.['@type']).toEqual(['VideoGame', 'WebApplication']);
  });

  it('describes the game as the page does', () => {
    expect(data?.name).toBe(game.product.name);
    expect(data?.description).toBe(
      document
        .querySelector('meta[name="description"]')
        ?.getAttribute('content'),
    );
    expect(data?.url).toBe(`${SITE}/en/`);
    expect(data?.image).toBe(`${SITE}/og.png`);
    expect(data?.inLanguage).toBe('en');
  });

  it('says it is a free game that plays in a browser, alone for now', () => {
    expect(data?.applicationCategory).toBe('GameApplication');
    expect(data?.browserRequirements).toBe('Requires JavaScript');
    expect(data?.playMode).toEqual(['https://schema.org/SinglePlayer']);
    expect(data?.offers).toEqual({
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'EUR',
    });
  });

  it('claims nothing it cannot back: no rating and no review', () => {
    expect(data).not.toHaveProperty('aggregateRating');
    expect(data).not.toHaveProperty('review');
  });
});

describe('the structured data of the other pages', () => {
  it.each([
    ['en/play/index.html', []],
    ['en/rules/index.html', []],
    ['en/faq/index.html', ['FAQPage']],
  ])('on %s is only %j', (page, types) => {
    const found = jsonLd(page).map(
      (item) => (item as { '@type': string })['@type'],
    );
    expect(found).toEqual(types);
  });
});

describe('sitemap.xml', () => {
  const xml = readBuilt('sitemap.xml');
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  it('is a sitemap in the standard namespace', () => {
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(xml).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    );
  });

  it('lists the address of every content page once, and nothing else', () => {
    expect(locations.toSorted()).toEqual(
      contentPages.map((page) => new URL(pageUrl(page), SITE).href).toSorted(),
    );
  });
});

describe('robots.txt', () => {
  it('lets every crawler in and points at the sitemap', () => {
    expect(readFileSync(join(distDir, 'robots.txt'), 'utf8')).toBe(
      `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`,
    );
  });
});
