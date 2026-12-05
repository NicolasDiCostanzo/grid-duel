import { en as game } from '@game/client/src/i18n/en';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  builtFiles,
  parse,
  readBuilt,
  tagText,
  textOf,
  visibleText,
} from '../test/built';
import {
  differenceKeys,
  faqKeys,
  interpretationKeys,
  originalWords,
  waysToPlay,
} from '../test/fixtures/content';
import { blessingRows, keeperRows, typeRows } from './content/rules';
import { contentPages, sourceFolders } from '../test/fixtures/pages';
import { t } from './i18n';

const siteDir = join(import.meta.dirname, '..');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : [path];
  });

describe('the home page', () => {
  const html = readBuilt('en/index.html');

  it('has one h1, from the translations, with the product name in it', () => {
    expect(tagText(html, 'h1')).toEqual([
      t('home.title', { name: game.product.name }),
    ]);
  });

  it('offers three ways to play, only the bot being available now', () => {
    const items = [...parse(html).querySelectorAll('.ways > li')];
    expect(items).toHaveLength(waysToPlay.length);
    expect(items.map((item) => item.querySelector('h3')?.textContent)).toEqual(
      waysToPlay.map((way) => t(`home.ways.${way}.title`)),
    );
    const status = items.map(
      (item) => item.querySelector('.ways__status')?.textContent,
    );
    expect(status).toEqual([
      t('home.status.now'),
      t('home.status.soon'),
      t('home.status.soon'),
    ]);
  });

  it('has a play button that opens the game', () => {
    const button = parse(html).querySelector('main a.button');
    expect(button?.getAttribute('href')).toBe('/en/play/');
    expect(button?.textContent?.trim()).toBe(t('home.cta'));
  });

  it('names the original game in one factual sentence, next to the non-affiliation line', () => {
    const [note] = [...parse(html).querySelectorAll('[data-original]')];
    expect(note?.textContent).toContain('Flockade');
    expect(note?.textContent).toContain('Cult of the Lamb');
    expect(note?.textContent).toContain(t('footer.nonAffiliation'));
  });

  it('says what the game is without running any JavaScript', () => {
    expect(textOf(html)).toContain(t('home.lead'));
  });

  it('declares its language', () => {
    expect(html).toMatch(/<html[^>]*lang="en"/);
  });
});

describe.each(contentPages)('the shared layout of %s', (page) => {
  const html = readBuilt(page);

  it('has the non-affiliation line in its footer', () => {
    const [footer] = tagText(html, 'footer');
    expect(footer).toContain(t('footer.nonAffiliation'));
  });

  it('has a header that links to the home page and to the game', () => {
    const [header] = html.match(/<header[\s\S]*?<\/header>/) ?? [''];
    expect(header).toContain('href="/en/"');
    expect(header).toContain('href="/en/play/"');
    expect(header).toContain('href="/en/rules/"');
    expect(header).toContain('href="/en/faq/"');
  });

  it('takes its design tokens from the game', () => {
    const css = [
      html,
      ...builtFiles()
        .filter((file) => file.endsWith('.css'))
        .map((file) => readBuilt(file)),
    ].join('\n');
    expect(css).toContain('--color-bg');
    expect(css).toContain('prefers-color-scheme:dark');
  });
});

describe('the game page', () => {
  const html = readBuilt('en/play/index.html');

  it('embeds the game as a client-only Vue island', () => {
    expect(html).toContain('<astro-island');
    expect(html).toMatch(/client="only"/);
    expect(html).toMatch(/renderer-url=/);
  });

  it('has one landmark and one h1 before any JavaScript runs', () => {
    expect(tagText(html, 'main')).toHaveLength(1);
    expect(tagText(html, 'h1')).toEqual([game.product.name]);
  });

  it('tells a visitor without JavaScript that the game needs it', () => {
    expect(tagText(html, 'noscript').join(' ')).toContain(t('play.noscript'));
  });

  it('ships the bot worker so the hard bot stays off the main thread', () => {
    expect(builtFiles().some((file) => /bot\.worker.*\.js$/.test(file))).toBe(
      true,
    );
  });
});

describe('the rules page', () => {
  const html = readBuilt('en/rules/index.html');
  const document = parse(html);
  const rows = (selector: string) =>
    [...document.querySelectorAll(`${selector} tbody tr`)].map((row) =>
      [...row.querySelectorAll('th, td')].map((cell) =>
        cell.textContent?.trim(),
      ),
    );

  it('has one h1', () => {
    expect(tagText(html, 'h1')).toEqual([t('rules.title')]);
  });

  it('maps our types to the original types', () => {
    expect(rows('table.types')).toEqual(
      typeRows().map(({ ours, original }) => [ours, original]),
    );
  });

  it('lists every blessing with its original and what it does', () => {
    expect(rows('table.blessings')).toEqual(
      blessingRows().map(({ ours, original, description }) => [
        ours,
        original,
        description,
      ]),
    );
  });

  it('lists every Keeper with its original and what it does', () => {
    expect(rows('table.keepers')).toEqual(
      keeperRows().map(({ ours, original, description }) => [
        ours,
        original,
        description,
      ]),
    );
  });

  it('lists the differences from the original and our other choices', () => {
    const lists = [
      ...document.querySelectorAll('ul.differences, ul.interpretations'),
    ];
    expect(lists.map((list) => list.querySelectorAll('li').length)).toEqual([
      differenceKeys.length,
      interpretationKeys.length,
    ]);
    const differences = lists[0]?.textContent ?? '';
    expect(differences).toContain('Trickster+');
    expect(differences.toLowerCase()).toContain('betting');
  });
});

describe('the FAQ page', () => {
  const html = readBuilt('en/faq/index.html');
  const document = parse(html);
  const data = JSON.parse(
    document.querySelector('script[type="application/ld+json"]')?.textContent ??
      '{}',
  ) as {
    '@context': string;
    '@type': string;
    mainEntity: {
      '@type': string;
      name: string;
      acceptedAnswer: { '@type': string; text: string };
    }[];
  };

  it('has one h1', () => {
    expect(tagText(html, 'h1')).toEqual([t('faq.title')]);
  });

  it('describes its questions as FAQPage structured data', () => {
    expect(data['@context']).toBe('https://schema.org');
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity).toHaveLength(faqKeys.length);
    for (const question of data.mainEntity) {
      expect(question['@type']).toBe('Question');
      expect(question.acceptedAnswer['@type']).toBe('Answer');
    }
  });

  it('matches the questions and answers a visitor can read', () => {
    const shown = [...document.querySelectorAll('main h2')].map((heading) => [
      heading.textContent?.trim(),
      heading.nextElementSibling?.textContent?.trim(),
    ]);
    expect(shown).toEqual(
      data.mainEntity.map(({ name, acceptedAnswer }) => [
        name,
        acceptedAnswer.text,
      ]),
    );
    const values = { name: game.product.name };
    expect(shown).toEqual(
      faqKeys.map((key) => [
        t(`faq.items.${key}.question`, values),
        t(`faq.items.${key}.answer`, values),
      ]),
    );
  });
});

describe.each(contentPages)('the original names on %s', (page) => {
  it('appear only in the sentences marked as factual', () => {
    const text = visibleText(readBuilt(page), ['[data-original]']);
    for (const word of originalWords) {
      const pattern = word.replace('+', '\\+');
      expect(text).not.toMatch(new RegExp(`\\b${pattern}\\b`));
    }
  });
});

describe('the locale structure', () => {
  it('keeps every page in a folder per locale, only the root redirects', () => {
    const pages = builtFiles().filter((file) => file.endsWith('.html'));
    for (const page of pages) {
      expect(page === 'index.html' || page.startsWith('en/')).toBe(true);
    }
  });

  it('sends the root to the English home page', () => {
    const root = readBuilt('index.html');
    expect(root).toContain('http-equiv="refresh"');
    expect(root).toContain('/en/');
  });
});

describe('the source', () => {
  it('does not hard-code the product name in a page, a layout or a component', () => {
    const offenders = sourceFolders
      .flatMap((folder) => sourceFiles(join(siteDir, folder)))
      .filter((file) => readFileSync(file, 'utf8').includes(game.product.name));
    expect(offenders).toEqual([]);
  });

  it('does not hard-code the non-affiliation line outside the translations', () => {
    const offenders = sourceFolders
      .flatMap((folder) => sourceFiles(join(siteDir, folder)))
      .filter((file) => readFileSync(file, 'utf8').includes('Massive Monster'));
    expect(offenders).toEqual([]);
  });
});
