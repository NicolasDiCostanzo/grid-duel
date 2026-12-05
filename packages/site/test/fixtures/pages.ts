export const contentPages = [
  'en/index.html',
  'en/play/index.html',
  'en/rules/index.html',
  'en/faq/index.html',
  'en/privacy/index.html',
] as const;
export const sourceFolders = [
  'src/pages',
  'src/layouts',
  'src/components',
] as const;

export const SITE = 'http://localhost:4321';

export const pageUrl = (file: string): string =>
  `/${file.replace(/index\.html$/, '')}`;
