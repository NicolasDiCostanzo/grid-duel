import { en as game } from '@game/client/src/i18n/en';
import { describe, expect, it } from 'vitest';
import { parse, readBuilt } from '../test/built';
import { SITE, contentPages, pageUrl } from '../test/fixtures/pages';
import { t } from './i18n';

const read = (page: string) => {
  const document = parse(readBuilt(page));
  const content = (selector: string) =>
    document.querySelector(selector)?.getAttribute('content') ?? null;
  const href = (selector: string) =>
    document.querySelector(selector)?.getAttribute('href') ?? null;
  return { document, content, href };
};

const titles = contentPages.map((page) => read(page).document.title);
const descriptions = contentPages.map(
  (page) => read(page).content('meta[name="description"]') ?? '',
);

describe.each(contentPages)('the search metadata of %s', (page) => {
  const { document, content, href } = read(page);
  const canonical = new URL(pageUrl(page), SITE).href;

  it('has exactly one title, with the product name in it', () => {
    expect(document.querySelectorAll('title')).toHaveLength(1);
    expect(document.title).toContain(game.product.name);
  });

  it('has exactly one description of a useful length', () => {
    expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(
      1,
    );
    const length = content('meta[name="description"]')?.length ?? 0;
    expect(length).toBeGreaterThanOrEqual(50);
    expect(length).toBeLessThanOrEqual(175);
  });

  it('has a canonical URL that is its own absolute address', () => {
    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(href('link[rel="canonical"]')).toBe(canonical);
  });

  it('declares only the English version, pointing at itself', () => {
    const alternates = [
      ...document.querySelectorAll('link[rel="alternate"][hreflang]'),
    ];
    expect(alternates.map((link) => link.getAttribute('hreflang'))).toEqual([
      'en',
    ]);
    expect(alternates[0]?.getAttribute('href')).toBe(canonical);
  });

  it('has the Open Graph tags of a website page with an image', () => {
    expect(content('meta[property="og:type"]')).toBe('website');
    expect(content('meta[property="og:site_name"]')).toBe(game.product.name);
    expect(content('meta[property="og:title"]')).toBe(document.title);
    expect(content('meta[property="og:description"]')).toBe(
      content('meta[name="description"]'),
    );
    expect(content('meta[property="og:url"]')).toBe(canonical);
    expect(content('meta[property="og:image"]')).toBe(`${SITE}/og.png`);
    expect(content('meta[property="og:image:width"]')).toBe('1200');
    expect(content('meta[property="og:image:height"]')).toBe('630');
    expect(content('meta[property="og:image:alt"]')).toBe(
      t('meta.ogImageAlt', { name: game.product.name }),
    );
  });

  it('asks for a large image card on social networks', () => {
    expect(content('meta[name="twitter:card"]')).toBe('summary_large_image');
  });

  it('has one h1 first and a heading order that never skips a level', () => {
    const levels = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(
      (heading) => Number(heading.tagName.slice(1)),
    );
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    expect(levels[0]).toBe(1);
    levels.slice(1).forEach((level, index) => {
      expect(level - (levels[index] ?? 0)).toBeLessThanOrEqual(1);
    });
  });
});

describe('across the content pages', () => {
  it('gives every page its own title and its own description', () => {
    expect(new Set(titles).size).toBe(contentPages.length);
    expect(new Set(descriptions).size).toBe(contentPages.length);
  });
});

describe('the root redirect page', () => {
  it('stays out of the index', () => {
    const { content } = read('index.html');
    expect(content('meta[name="robots"]')).toBe('noindex');
  });
});
