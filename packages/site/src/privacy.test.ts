import { en as game } from '@game/client/src/i18n/en';
import { describe, expect, it } from 'vitest';
import { parse, readBuilt, tagText } from '../test/built';
import { t } from './i18n';

describe('the privacy notice', () => {
  const html = readBuilt('en/privacy/index.html');
  const document = parse(html);
  const values = { name: game.product.name };

  it('has one h1', () => {
    expect(tagText(html, 'h1')).toEqual([t('privacy.title')]);
  });

  it('says what is stored, why, for how long, and what the player can do', () => {
    const headings = [...document.querySelectorAll('main h2')].map((heading) =>
      heading.textContent?.trim(),
    );
    expect(headings).toEqual([
      t('privacy.stored.title'),
      t('privacy.why.title'),
      t('privacy.retention.title'),
      t('privacy.choices.title'),
      t('privacy.contact.title'),
    ]);
  });

  it('names the identifier in local storage and says nothing else is stored', () => {
    const text = document.querySelector('main')?.textContent ?? '';
    expect(text).toContain(t('privacy.stored.identifier'));
    expect(text).toContain(t('privacy.stored.nothingElse'));
    expect(text).toContain(t('privacy.intro', values));
  });

  it('puts the reset button on the page as a client-only island', () => {
    const island = document.querySelector('main astro-island');
    expect(island?.getAttribute('client')).toBe('only');
    expect(island?.getAttribute('component-url')).toMatch(/ResetIdentity/);
  });

  it('tells a visitor without JavaScript what to do instead', () => {
    expect(tagText(html, 'noscript').join(' ')).toContain(
      t('privacy.noscript'),
    );
  });

  it('is marked as a draft until its text is approved', () => {
    const banner = document.querySelector('[data-draft]');
    expect(banner?.textContent?.trim()).toBe(t('privacy.draft'));
  });
});
