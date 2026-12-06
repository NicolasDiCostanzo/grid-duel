import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse, readBuilt } from '../test/built';
import { contentPages } from '../test/fixtures/pages';
import { verificationTags } from './content/verification';

const GOOGLE = 'Qk3_pL0x-9aXvT2yNfW1cRz8uE5hGdYbJm6oSiA4tKw';
const BING = '0123456789ABCDEF0123456789ABCDEF';

describe('verificationTags', () => {
  it('gives no tag when no token is set', () => {
    expect(verificationTags({})).toEqual([]);
    expect(
      verificationTags({
        GOOGLE_SITE_VERIFICATION: '',
        BING_SITE_VERIFICATION: '  ',
      }),
    ).toEqual([]);
  });

  it('gives the Google tag for its token, and the Bing tag for its own', () => {
    expect(verificationTags({ GOOGLE_SITE_VERIFICATION: GOOGLE })).toEqual([
      { name: 'google-site-verification', content: GOOGLE },
    ]);
    expect(verificationTags({ BING_SITE_VERIFICATION: BING })).toEqual([
      { name: 'msvalidate.01', content: BING },
    ]);
  });

  it('gives both, and trims a token that came with spaces or a newline', () => {
    expect(
      verificationTags({
        GOOGLE_SITE_VERIFICATION: ` ${GOOGLE}\n`,
        BING_SITE_VERIFICATION: BING,
      }).map(({ name, content }) => [name, content]),
    ).toEqual([
      ['google-site-verification', GOOGLE],
      ['msvalidate.01', BING],
    ]);
  });

  it.each(['abc"def', 'a b', '<script>', 'x'.repeat(201)])(
    'refuses a token that is not made of letters, digits, - and _ (%j)',
    (token) => {
      expect(() =>
        verificationTags({ GOOGLE_SITE_VERIFICATION: token }),
      ).toThrow(/GOOGLE_SITE_VERIFICATION/);
      expect(() => verificationTags({ BING_SITE_VERIFICATION: token })).toThrow(
        /BING_SITE_VERIFICATION/,
      );
    },
  );
});

describe('the default build', () => {
  it.each(contentPages)('has no verification tag on %s', (page) => {
    const document = parse(readBuilt(page));
    expect(
      document.querySelector('meta[name="google-site-verification"]'),
    ).toBeNull();
    expect(document.querySelector('meta[name="msvalidate.01"]')).toBeNull();
  });
});

describe('a build with both tokens set', () => {
  const out = mkdtempSync(join(tmpdir(), 'site-verification-'));

  beforeAll(() => {
    execFileSync('npx', ['astro', 'build', '--outDir', out], {
      cwd: join(import.meta.dirname, '..'),
      env: {
        ...process.env,
        ASTRO_TELEMETRY_DISABLED: '1',
        GOOGLE_SITE_VERIFICATION: GOOGLE,
        BING_SITE_VERIFICATION: BING,
      },
      stdio: 'pipe',
    });
  }, 60_000);

  afterAll(() => {
    rmSync(out, { recursive: true, force: true });
  });

  it.each(contentPages)('puts both tags in the head of %s', (page) => {
    const document = parse(readFileSync(join(out, page), 'utf8'));
    expect(
      document
        .querySelector('head meta[name="google-site-verification"]')
        ?.getAttribute('content'),
    ).toBe(GOOGLE);
    expect(
      document
        .querySelector('head meta[name="msvalidate.01"]')
        ?.getAttribute('content'),
    ).toBe(BING);
  });
});
