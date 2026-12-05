import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { en as game } from '@game/client/src/i18n/en';
import { t } from '../i18n';

const client = join(import.meta.dirname, '../../../client/src');

const TOKENS = [
  'color-bg',
  'color-text',
  'color-muted',
  'color-player',
  'color-opponent',
] as const;

const SHAPES = [
  ['type-0', 'mine'],
  ['type-1', 'mine'],
  ['type-2', 'theirs'],
  ['shepherd', 'theirs'],
] as const;

const tokenValue = (name: (typeof TOKENS)[number]): string => {
  const css =
    readFileSync(join(client, 'styles/tokens.css'), 'utf8').split(
      '@media',
    )[0] ?? '';
  const value = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]+)`))?.[1];
  if (value === undefined) {
    throw new Error(`Token ${name} not found`);
  }
  return value;
};

const lightTokens = (): string =>
  TOKENS.map((name) => `--${name}:${tokenValue(name)}`).join(';');

export const faviconSvg = (): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="30" cy="50" r="24" fill="${tokenValue('color-player')}"/><path d="M72 22 L98 50 L72 78 L46 50 Z" fill="${tokenValue('color-opponent')}"/></svg>\n`;

const shape = (file: string, side: string): string =>
  readFileSync(join(client, `assets/svg/${file}.svg`), 'utf8')
    .trim()
    .replace('<svg ', `<svg class="${side}" `);

export const ogHtml = (): string =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
:root{${lightTokens()}}
body{margin:0;width:1200px;height:630px;box-sizing:border-box;padding:0 96px;display:flex;flex-direction:column;justify-content:center;background:var(--color-bg);color:var(--color-text);font-family:system-ui,sans-serif}
h1{margin:0;font-size:120px;line-height:1.05}
p{margin:24px 0 0;font-size:48px;color:var(--color-muted)}
.shapes{display:flex;gap:40px;margin-top:72px}
svg{width:104px;height:104px}
.mine{fill:var(--color-player)}
.theirs{fill:var(--color-opponent)}
</style></head><body><h1>${game.product.name}</h1><p>${t('meta.ogTagline')}</p><div class="shapes">${SHAPES.map(([file, side]) => shape(file, side)).join('')}</div></body></html>`;
